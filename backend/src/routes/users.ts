import { createHash } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool";
import { requireSession } from "../middleware/require-session";

export const usersRouter = Router();
const usernameSchema = z.string().min(3).max(30).regex(/^[a-zA-Z0-9_.]+$/);

usersRouter.get("/:username", async (req, res) => {
  const parsed = usernameSchema.safeParse(req.params.username);
  if (!parsed.success) return res.status(400).json({ error: { code: "INVALID_USERNAME", message: "Username is invalid." } });
  try {
    const result = await pool.query(
      `SELECT u.id, u.username, u.display_name, u.created_at, u.profile_visibility,
              (SELECT COUNT(*)::int FROM user_follows f WHERE f.following_id = u.id) AS follower_count,
              (SELECT COUNT(*)::int FROM user_follows f WHERE f.follower_id = u.id) AS following_count
       FROM users u
       WHERE lower(u.username) = lower($1)
       LIMIT 1`,
      [parsed.data]
    );
    if (!result.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Creator not found." } });
    const creator = result.rows[0];
    const bearer = req.header("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{40,100})$/)?.[1];
    let viewerId: string | null = null;
    if (bearer) {
      const tokenHash = createHash("sha256").update(bearer).digest("hex");
      const session = await pool.query(
        "SELECT user_id FROM user_sessions WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()",
        [tokenHash]
      );
      if (session.rowCount) viewerId = session.rows[0].user_id as string;
    }
    if (viewerId && viewerId !== creator.id) {
      const blocked = await pool.query(
        "SELECT 1 FROM user_blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1",
        [viewerId, creator.id]
      );
      if (blocked.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Creator not found." } });
    }
    if (creator.profile_visibility === "private" && viewerId !== creator.id) {
      if (!viewerId) return res.status(403).json({ error: { code: "PRIVATE_PROFILE", message: "Follow this creator to view their profile." } });
      const follows = await pool.query(
        "SELECT 1 FROM user_follows WHERE follower_id = $1 AND following_id = $2",
        [viewerId, creator.id]
      );
      if (!follows.rowCount) return res.status(403).json({ error: { code: "PRIVATE_PROFILE", message: "Follow this creator to view their profile." } });
    }
    delete creator.profile_visibility;
    delete creator.id;
    return res.status(200).json({ user: creator });
  } catch {
    return res.status(503).json({ error: { code: "PROFILE_UNAVAILABLE", message: "Creator profile is temporarily unavailable." } });
  }
});

usersRouter.get("/:username/follow", requireSession, async (req, res) => {
  const parsed = usernameSchema.safeParse(req.params.username);
  if (!parsed.success) return res.status(400).json({ error: { code: "INVALID_USERNAME", message: "Username is invalid." } });
  try {
    const target = await pool.query("SELECT id FROM users WHERE lower(username) = lower($1) LIMIT 1", [parsed.data]);
    if (!target.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Creator not found." } });
    const blocked = await pool.query(
      "SELECT 1 FROM user_blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1",
      [res.locals.user.id, target.rows[0].id]
    );
    if (blocked.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Creator not found." } });
    const result = await pool.query(
      "SELECT 1 FROM user_follows WHERE follower_id = $1 AND following_id = $2",
      [res.locals.user.id, target.rows[0].id]
    );
    return res.status(200).json({ following: result.rowCount === 1 });
  } catch {
    return res.status(503).json({ error: { code: "FOLLOW_STATUS_UNAVAILABLE", message: "Follow status is temporarily unavailable." } });
  }
});

usersRouter.post("/:username/follow", requireSession, async (req, res) => {
  const parsed = usernameSchema.safeParse(req.params.username);
  if (!parsed.success) return res.status(400).json({ error: { code: "INVALID_USERNAME", message: "Username is invalid." } });
  try {
    const target = await pool.query("SELECT id FROM users WHERE lower(username) = lower($1) LIMIT 1", [parsed.data]);
    if (!target.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Creator not found." } });
    const targetId = target.rows[0].id as string;
    const followerId = res.locals.user.id as string;
    if (targetId === followerId) return res.status(400).json({ error: { code: "SELF_FOLLOW_NOT_ALLOWED", message: "You cannot follow your own account." } });
    const blocked = await pool.query(
      "SELECT 1 FROM user_blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1) LIMIT 1",
      [followerId, targetId]
    );
    if (blocked.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Creator not found." } });
    await pool.query(
      "INSERT INTO user_follows (follower_id, following_id) VALUES ($1, $2) ON CONFLICT (follower_id, following_id) DO NOTHING",
      [followerId, targetId]
    );
    const counts = await pool.query(
      "SELECT COUNT(*)::int AS follower_count FROM user_follows WHERE following_id = $1",
      [targetId]
    );
    return res.status(200).json({ following: true, followerCount: counts.rows[0].follower_count });
  } catch {
    return res.status(503).json({ error: { code: "FOLLOW_UNAVAILABLE", message: "Follow action is temporarily unavailable." } });
  }
});

usersRouter.delete("/:username/follow", requireSession, async (req, res) => {
  const parsed = usernameSchema.safeParse(req.params.username);
  if (!parsed.success) return res.status(400).json({ error: { code: "INVALID_USERNAME", message: "Username is invalid." } });
  try {
    const target = await pool.query("SELECT id FROM users WHERE lower(username) = lower($1) LIMIT 1", [parsed.data]);
    if (!target.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Creator not found." } });
    const targetId = target.rows[0].id as string;
    const followerId = res.locals.user.id as string;
    await pool.query("DELETE FROM user_follows WHERE follower_id = $1 AND following_id = $2", [followerId, targetId]);
    const counts = await pool.query(
      "SELECT COUNT(*)::int AS follower_count FROM user_follows WHERE following_id = $1",
      [targetId]
    );
    return res.status(200).json({ following: false, followerCount: counts.rows[0].follower_count });
  } catch {
    return res.status(503).json({ error: { code: "UNFOLLOW_UNAVAILABLE", message: "Unfollow action is temporarily unavailable." } });
  }
});
