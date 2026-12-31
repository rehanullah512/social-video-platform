import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool";
import { requireSession } from "../middleware/require-session";

export const postsRouter = Router();
postsRouter.use(requireSession);

const createPostSchema = z.object({
  mediaAssetId: z.string().uuid(),
  caption: z.string().trim().max(2200).default(""),
  visibility: z.enum(["public", "followers", "private"]).default("public")
}).strict();

function encodeCursor(createdAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ createdAt, id })).toString("base64url");
}

function decodeCursor(value: string | undefined): { createdAt: string; id: string } | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as { createdAt?: unknown; id?: unknown };
    const createdAt = z.string().datetime().safeParse(parsed.createdAt);
    const id = z.string().uuid().safeParse(parsed.id);
    return createdAt.success && id.success ? { createdAt: createdAt.data, id: id.data } : null;
  } catch {
    return null;
  }
}

postsRouter.post("/posts", async (req, res) => {
  const parsed = createPostSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Provide a valid ready media asset, caption and visibility." } });
  try {
    const asset = await pool.query(
      "SELECT id FROM media_assets WHERE id = $1 AND owner_id = $2 AND status = 'ready'",
      [parsed.data.mediaAssetId, res.locals.user.id]
    );
    if (!asset.rowCount) return res.status(404).json({ error: { code: "MEDIA_NOT_READY", message: "A ready media asset owned by your account is required." } });
    const result = await pool.query(
      `INSERT INTO creator_posts (owner_id, media_asset_id, caption, visibility)
       VALUES ($1, $2, $3, $4)
       RETURNING id, caption, visibility, status, created_at`,
      [res.locals.user.id, parsed.data.mediaAssetId, parsed.data.caption, parsed.data.visibility]
    );
    return res.status(201).json({ post: result.rows[0] });
  } catch {
    return res.status(503).json({ error: { code: "POST_CREATE_UNAVAILABLE", message: "Post could not be created." } });
  }
});

postsRouter.get("/feed", async (req, res) => {
  const limit = z.coerce.number().int().min(1).max(50).safeParse(req.query.limit ?? 20);
  const cursor = decodeCursor(typeof req.query.cursor === "string" ? req.query.cursor : undefined);
  if (!limit.success || (req.query.cursor !== undefined && !cursor)) {
    return res.status(400).json({ error: { code: "INVALID_FEED_CURSOR", message: "Feed pagination parameters are invalid." } });
  }
  try {
    const result = await pool.query(
      `SELECT p.id, p.caption, p.visibility, p.created_at,
              u.username, u.display_name,
              m.id AS media_asset_id, m.duration_ms, m.width, m.height,
              EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked_by_viewer,
              (SELECT COUNT(*)::int FROM post_likes l WHERE l.post_id = p.id) AS like_count
       FROM creator_posts p
       JOIN users u ON u.id = p.owner_id
       JOIN media_assets m ON m.id = p.media_asset_id
       WHERE p.status = 'published'
         AND m.status = 'ready'
         AND ($2::timestamptz IS NULL OR (p.created_at, p.id) < ($2::timestamptz, $3::uuid))
         AND (
           p.owner_id = $1
           OR (p.visibility = 'public' AND u.profile_visibility = 'public')
           OR (
             p.visibility = 'followers'
             AND EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = $1 AND f.following_id = p.owner_id)
           )
           OR (
             u.profile_visibility = 'private'
             AND p.visibility <> 'private'
             AND EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = $1 AND f.following_id = p.owner_id)
           )
         )
         AND NOT EXISTS (
           SELECT 1 FROM user_blocks b
           WHERE (b.blocker_id = $1 AND b.blocked_id = p.owner_id)
              OR (b.blocker_id = p.owner_id AND b.blocked_id = $1)
         )
         AND NOT EXISTS (
           SELECT 1 FROM user_mutes mu WHERE mu.muter_id = $1 AND mu.muted_id = p.owner_id
         )
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT $4`,
      [res.locals.user.id, cursor?.createdAt ?? null, cursor?.id ?? null, limit.data + 1]
    );
    const hasMore = result.rows.length > limit.data;
    const rows = hasMore ? result.rows.slice(0, limit.data) : result.rows;
    const last = rows[rows.length - 1];
    return res.status(200).json({
      posts: rows,
      nextCursor: hasMore && last ? encodeCursor(new Date(last.created_at).toISOString(), last.id) : null
    });
  } catch {
    return res.status(503).json({ error: { code: "FEED_UNAVAILABLE", message: "Feed is temporarily unavailable." } });
  }
});

postsRouter.post("/posts/:postId/like", async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.postId);
  if (!id.success) return res.status(400).json({ error: { code: "INVALID_POST_ID", message: "Post id is invalid." } });
  try {
    const post = await pool.query(
      `SELECT p.owner_id FROM creator_posts p
       JOIN media_assets m ON m.id = p.media_asset_id
       JOIN users u ON u.id = p.owner_id
       WHERE p.id = $1 AND p.status = 'published' AND m.status = 'ready'
         AND (
           p.owner_id = $2
           OR (p.visibility = 'public' AND u.profile_visibility = 'public')
           OR (p.visibility = 'followers' AND EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = $2 AND f.following_id = p.owner_id))
           OR (u.profile_visibility = 'private' AND p.visibility <> 'private' AND EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = $2 AND f.following_id = p.owner_id))
         )
         AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id = $2 AND b.blocked_id = p.owner_id) OR (b.blocker_id = p.owner_id AND b.blocked_id = $2))`,
      [id.data, res.locals.user.id]
    );
    if (!post.rowCount) return res.status(404).json({ error: { code: "POST_NOT_FOUND", message: "Post not found." } });
    await pool.query("INSERT INTO post_likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [id.data, res.locals.user.id]);
    return res.status(200).json({ liked: true });
  } catch {
    return res.status(503).json({ error: { code: "LIKE_UNAVAILABLE", message: "Like action is temporarily unavailable." } });
  }
});

postsRouter.delete("/posts/:postId/like", async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.postId);
  if (!id.success) return res.status(400).json({ error: { code: "INVALID_POST_ID", message: "Post id is invalid." } });
  try {
    await pool.query("DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2", [id.data, res.locals.user.id]);
    return res.status(200).json({ liked: false });
  } catch {
    return res.status(503).json({ error: { code: "UNLIKE_UNAVAILABLE", message: "Unlike action is temporarily unavailable." } });
  }
});
