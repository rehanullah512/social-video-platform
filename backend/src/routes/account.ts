import { Router } from "express";
import { pool } from "../db/pool";
import { requireSession } from "../middleware/require-session";

export const accountRouter = Router();
accountRouter.use(requireSession);

accountRouter.get("/account/export", async (_req, res) => {
  const userId = res.locals.user.id as string;
  try {
    const [profile, following, followers, blocks, mutes, posts, likes, reports, contentReports, sessions, consents] = await Promise.all([
      pool.query(
        "SELECT id, email, username, display_name, profile_visibility, created_at, updated_at FROM users WHERE id = $1",
        [userId]
      ),
      pool.query(
        `SELECT u.username, u.display_name, f.created_at
         FROM user_follows f JOIN users u ON u.id = f.following_id
         WHERE f.follower_id = $1 ORDER BY f.created_at DESC`,
        [userId]
      ),
      pool.query(
        `SELECT u.username, u.display_name, f.created_at
         FROM user_follows f JOIN users u ON u.id = f.follower_id
         WHERE f.following_id = $1 ORDER BY f.created_at DESC`,
        [userId]
      ),
      pool.query(
        `SELECT u.username, b.created_at FROM user_blocks b
         JOIN users u ON u.id = b.blocked_id WHERE b.blocker_id = $1`,
        [userId]
      ),
      pool.query(
        `SELECT u.username, m.created_at FROM user_mutes m
         JOIN users u ON u.id = m.muted_id WHERE m.muter_id = $1`,
        [userId]
      ),
      pool.query(
        `SELECT p.id, p.caption, p.visibility, p.status, p.created_at,
                m.id AS media_asset_id, m.declared_mime_type, m.byte_size, m.duration_ms, m.status AS media_status
         FROM creator_posts p JOIN media_assets m ON m.id = p.media_asset_id
         WHERE p.owner_id = $1 ORDER BY p.created_at DESC`,
        [userId]
      ),
      pool.query(
        `SELECT l.post_id, l.created_at FROM post_likes l
         WHERE l.user_id = $1 ORDER BY l.created_at DESC`,
        [userId]
      ),
      pool.query(
        `SELECT id, category, details, status, created_at, updated_at
         FROM user_reports WHERE reporter_id = $1 ORDER BY created_at DESC`,
        [userId]
      ),
      pool.query(
        `SELECT r.id, r.category, r.details, r.status, r.created_at, p.id AS post_id
         FROM content_reports r JOIN creator_posts p ON p.id = r.post_id
         WHERE r.reporter_id = $1 ORDER BY r.created_at DESC`,
        [userId]
      ),
      pool.query(
        "SELECT created_at, expires_at, revoked_at FROM user_sessions WHERE user_id = $1 ORDER BY created_at DESC",
        [userId]
      ),
      pool.query(
        "SELECT notice_version, consent_type, accepted, recorded_at, source FROM user_privacy_consents WHERE user_id = $1 ORDER BY recorded_at DESC",
        [userId]
      )
    ]);
    if (!profile.rowCount) return res.status(404).json({ error: { code: "ACCOUNT_NOT_FOUND", message: "Account not found." } });
    return res.status(200).json({
      exportVersion: 1,
      generatedAt: new Date().toISOString(),
      profile: profile.rows[0],
      socialGraph: { following: following.rows, followers: followers.rows, blocked: blocks.rows, muted: mutes.rows },
      posts: posts.rows,
      likes: likes.rows,
      reportsSubmitted: { accounts: reports.rows, posts: contentReports.rows },
      sessions: sessions.rows,
      privacyConsents: consents.rows
    });
  } catch {
    return res.status(503).json({ error: { code: "EXPORT_UNAVAILABLE", message: "Account export is temporarily unavailable." } });
  }
});
