import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool";
import { requireSession } from "../middleware/require-session";

export const reportsRouter = Router();
const reportSchema = z.object({
  category: z.enum(["harassment", "spam", "impersonation", "sexual_content", "violence", "child_safety", "other"]),
  details: z.string().trim().max(2000).default("")
}).strict();
const statusSchema = z.object({
  status: z.enum(["under_review", "actioned", "dismissed"]),
  reason: z.string().trim().max(2000).default("")
}).strict();
const appealSchema = z.object({ details: z.string().trim().min(20).max(2000) }).strict();

reportsRouter.post("/reports/users/:username", requireSession, async (req, res) => {
  const username = z.string().min(3).max(30).regex(/^[a-zA-Z0-9_.]+$/).safeParse(req.params.username);
  const parsed = reportSchema.safeParse(req.body);
  if (!username.success || !parsed.success) {
    return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Check the report category, username and details." } });
  }
  try {
    const target = await pool.query("SELECT id FROM users WHERE lower(username) = lower($1)", [username.data]);
    if (!target.rowCount) return res.status(404).json({ error: { code: "USER_NOT_FOUND", message: "Account not found." } });
    if (target.rows[0].id === res.locals.user.id) return res.status(400).json({ error: { code: "SELF_REPORT_NOT_ALLOWED", message: "You cannot report your own account." } });
    const result = await pool.query(
      "INSERT INTO user_reports (reporter_id, target_user_id, category, details) VALUES ($1, $2, $3, $4) RETURNING id, status, created_at",
      [res.locals.user.id, target.rows[0].id, parsed.data.category, parsed.data.details]
    );
    return res.status(201).json({ report: result.rows[0] });
  } catch {
    return res.status(503).json({ error: { code: "REPORT_UNAVAILABLE", message: "Your report could not be submitted." } });
  }
});

reportsRouter.get("/moderation/reports", requireSession, async (_req, res) => {
  if (!["moderator", "admin"].includes(res.locals.user.account_role)) {
    return res.status(403).json({ error: { code: "MODERATOR_REQUIRED", message: "Moderator access is required." } });
  }
  try {
    const result = await pool.query(
      `SELECT r.id, r.category, r.details, r.status, r.created_at,
              reporter.username AS reporter_username, target.username AS target_username
       FROM user_reports r
       JOIN users reporter ON reporter.id = r.reporter_id
       JOIN users target ON target.id = r.target_user_id
       WHERE r.status IN ('pending', 'under_review')
       ORDER BY r.created_at ASC
       LIMIT 100`
    );
    return res.status(200).json({ reports: result.rows });
  } catch {
    return res.status(503).json({ error: { code: "MODERATION_QUEUE_UNAVAILABLE", message: "Moderation queue is temporarily unavailable." } });
  }
});

reportsRouter.patch("/moderation/reports/:reportId", requireSession, async (req, res) => {
  if (!["moderator", "admin"].includes(res.locals.user.account_role)) {
    return res.status(403).json({ error: { code: "MODERATOR_REQUIRED", message: "Moderator access is required." } });
  }
  const id = z.string().uuid().safeParse(req.params.reportId);
  const parsed = statusSchema.safeParse(req.body);
  if (!id.success || !parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid report update." } });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      "UPDATE user_reports SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status",
      [parsed.data.status, id.data]
    );
    if (!updated.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: { code: "REPORT_NOT_FOUND", message: "Report not found." } });
    }
    await client.query(
      "INSERT INTO moderation_events (report_id, actor_user_id, event_type, reason) VALUES ($1, $2, $3, $4)",
      [id.data, res.locals.user.id, parsed.data.status, parsed.data.reason]
    );
    await client.query("COMMIT");
    return res.status(200).json({ report: updated.rows[0] });
  } catch {
    await client.query("ROLLBACK");
    return res.status(503).json({ error: { code: "REPORT_UPDATE_UNAVAILABLE", message: "Report could not be updated." } });
  } finally {
    client.release();
  }
});

reportsRouter.post("/moderation/reports/:reportId/appeal", requireSession, async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.reportId);
  const parsed = appealSchema.safeParse(req.body);
  if (!id.success || !parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Appeal details must be 20–2000 characters." } });
  try {
    const report = await pool.query(
      "SELECT target_user_id, status FROM user_reports WHERE id = $1",
      [id.data]
    );
    if (!report.rowCount || report.rows[0].target_user_id !== res.locals.user.id || report.rows[0].status !== "actioned") {
      return res.status(404).json({ error: { code: "APPEAL_NOT_AVAILABLE", message: "No appealable moderation action was found." } });
    }
    const result = await pool.query(
      "INSERT INTO moderation_appeals (report_id, appellant_id, details) VALUES ($1, $2, $3) ON CONFLICT (report_id, appellant_id) DO NOTHING RETURNING id, status, created_at",
      [id.data, res.locals.user.id, parsed.data.details]
    );
    if (!result.rowCount) return res.status(409).json({ error: { code: "APPEAL_ALREADY_EXISTS", message: "An appeal has already been submitted." } });
    return res.status(201).json({ appeal: result.rows[0] });
  } catch {
    return res.status(503).json({ error: { code: "APPEAL_UNAVAILABLE", message: "Appeal could not be submitted." } });
  }
});


reportsRouter.post("/reports/posts/:postId", requireSession, async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.postId);
  const parsed = reportSchema.safeParse(req.body);
  if (!id.success || !parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Check the post id, report category and details." } });
  try {
    const post = await pool.query("SELECT id, owner_id FROM creator_posts WHERE id = $1 AND status = 'published'", [id.data]);
    if (!post.rowCount) return res.status(404).json({ error: { code: "POST_NOT_FOUND", message: "Post not found." } });
    if (post.rows[0].owner_id === res.locals.user.id) return res.status(400).json({ error: { code: "SELF_REPORT_NOT_ALLOWED", message: "You cannot report your own post." } });
    const result = await pool.query(
      "INSERT INTO content_reports (reporter_id, post_id, category, details) VALUES ($1, $2, $3, $4) ON CONFLICT (reporter_id, post_id) DO NOTHING RETURNING id, status, created_at",
      [res.locals.user.id, id.data, parsed.data.category, parsed.data.details]
    );
    if (!result.rowCount) return res.status(409).json({ error: { code: "DUPLICATE_REPORT", message: "You have already reported this post." } });
    return res.status(201).json({ report: result.rows[0] });
  } catch {
    return res.status(503).json({ error: { code: "CONTENT_REPORT_UNAVAILABLE", message: "Post report could not be submitted." } });
  }
});

reportsRouter.get("/moderation/content-reports", requireSession, async (_req, res) => {
  if (!["moderator", "admin"].includes(res.locals.user.account_role)) {
    return res.status(403).json({ error: { code: "MODERATOR_REQUIRED", message: "Moderator access is required." } });
  }
  try {
    const result = await pool.query(
      `SELECT r.id, r.category, r.details, r.status, r.created_at,
              reporter.username AS reporter_username, owner.username AS owner_username,
              p.caption, p.id AS post_id
       FROM content_reports r
       JOIN users reporter ON reporter.id = r.reporter_id
       JOIN creator_posts p ON p.id = r.post_id
       JOIN users owner ON owner.id = p.owner_id
       WHERE r.status IN ('pending', 'under_review')
       ORDER BY r.created_at ASC
       LIMIT 100`
    );
    return res.status(200).json({ reports: result.rows });
  } catch {
    return res.status(503).json({ error: { code: "CONTENT_QUEUE_UNAVAILABLE", message: "Content moderation queue is unavailable." } });
  }
});

reportsRouter.patch("/moderation/content-reports/:reportId", requireSession, async (req, res) => {
  if (!["moderator", "admin"].includes(res.locals.user.account_role)) {
    return res.status(403).json({ error: { code: "MODERATOR_REQUIRED", message: "Moderator access is required." } });
  }
  const id = z.string().uuid().safeParse(req.params.reportId);
  const parsed = statusSchema.safeParse(req.body);
  if (!id.success || !parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid content report update." } });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      "UPDATE content_reports SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, post_id, status",
      [parsed.data.status, id.data]
    );
    if (!updated.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: { code: "REPORT_NOT_FOUND", message: "Content report not found." } });
    }
    if (parsed.data.status === "actioned") {
      await client.query("UPDATE creator_posts SET status = 'removed', updated_at = NOW() WHERE id = $1", [updated.rows[0].post_id]);
    }
    await client.query(
      "INSERT INTO content_moderation_events (content_report_id, actor_user_id, event_type, reason) VALUES ($1, $2, $3, $4)",
      [id.data, res.locals.user.id, parsed.data.status, parsed.data.reason]
    );
    await client.query("COMMIT");
    return res.status(200).json({ report: { id: updated.rows[0].id, status: updated.rows[0].status } });
  } catch {
    await client.query("ROLLBACK");
    return res.status(503).json({ error: { code: "CONTENT_REPORT_UPDATE_UNAVAILABLE", message: "Content report could not be updated." } });
  } finally {
    client.release();
  }
});
