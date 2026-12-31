import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool";
import { requireSession } from "../middleware/require-session";

export const privacyRouter = Router();
const usernameSchema = z.string().min(3).max(30).regex(/^[a-zA-Z0-9_.]+$/);
const visibilitySchema = z.object({ profileVisibility: z.enum(["public", "private"]) }).strict();

privacyRouter.use(requireSession);

privacyRouter.get("/me/privacy", async (_req, res) => {
  try {
    const result = await pool.query("SELECT profile_visibility FROM users WHERE id = $1", [res.locals.user.id]);
    if (!result.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Account not found." } });
    return res.status(200).json({ profileVisibility: result.rows[0].profile_visibility });
  } catch {
    return res.status(503).json({ error: { code: "PRIVACY_UNAVAILABLE", message: "Privacy settings are temporarily unavailable." } });
  }
});

privacyRouter.patch("/me/privacy", async (req, res) => {
  const parsed = visibilitySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Choose public or private profile visibility." } });
  try {
    await pool.query("UPDATE users SET profile_visibility = $1, updated_at = NOW() WHERE id = $2", [parsed.data.profileVisibility, res.locals.user.id]);
    return res.status(200).json({ profileVisibility: parsed.data.profileVisibility });
  } catch {
    return res.status(503).json({ error: { code: "PRIVACY_UPDATE_UNAVAILABLE", message: "Privacy settings could not be updated." } });
  }
});

async function relationshipTarget(username: string, res: import("express").Response) {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "INVALID_USERNAME", message: "Username is invalid." } });
    return null;
  }
  const target = await pool.query("SELECT id FROM users WHERE lower(username) = lower($1) LIMIT 1", [parsed.data]);
  if (!target.rowCount) {
    res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Account not found." } });
    return null;
  }
  if (target.rows[0].id === res.locals.user.id) {
    res.status(400).json({ error: { code: "SELF_RELATION_NOT_ALLOWED", message: "You cannot apply this action to your own account." } });
    return null;
  }
  return target.rows[0].id as string;
}

privacyRouter.post("/blocks/:username", async (req, res) => {
  const client = await pool.connect();
  try {
    const targetId = await relationshipTarget(req.params.username, res);
    if (!targetId) return;
    await client.query("BEGIN");
    await client.query("INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [res.locals.user.id, targetId]);
    await client.query("DELETE FROM user_follows WHERE (follower_id = $1 AND following_id = $2) OR (follower_id = $2 AND following_id = $1)", [res.locals.user.id, targetId]);
    await client.query("COMMIT");
    return res.status(200).json({ blocked: true });
  } catch {
    await client.query("ROLLBACK");
    return res.status(503).json({ error: { code: "BLOCK_UNAVAILABLE", message: "Block action is temporarily unavailable." } });
  } finally {
    client.release();
  }
});

privacyRouter.delete("/blocks/:username", async (req, res) => {
  try {
    const targetId = await relationshipTarget(req.params.username, res);
    if (!targetId) return;
    await pool.query("DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2", [res.locals.user.id, targetId]);
    return res.status(200).json({ blocked: false });
  } catch {
    return res.status(503).json({ error: { code: "UNBLOCK_UNAVAILABLE", message: "Unblock action is temporarily unavailable." } });
  }
});

privacyRouter.post("/mutes/:username", async (req, res) => {
  try {
    const targetId = await relationshipTarget(req.params.username, res);
    if (!targetId) return;
    await pool.query("INSERT INTO user_mutes (muter_id, muted_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [res.locals.user.id, targetId]);
    return res.status(200).json({ muted: true });
  } catch {
    return res.status(503).json({ error: { code: "MUTE_UNAVAILABLE", message: "Mute action is temporarily unavailable." } });
  }
});

privacyRouter.delete("/mutes/:username", async (req, res) => {
  try {
    const targetId = await relationshipTarget(req.params.username, res);
    if (!targetId) return;
    await pool.query("DELETE FROM user_mutes WHERE muter_id = $1 AND muted_id = $2", [res.locals.user.id, targetId]);
    return res.status(200).json({ muted: false });
  } catch {
    return res.status(503).json({ error: { code: "UNMUTE_UNAVAILABLE", message: "Unmute action is temporarily unavailable." } });
  }
});
