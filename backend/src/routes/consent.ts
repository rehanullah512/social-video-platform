import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool";
import { requireSession } from "../middleware/require-session";

export const consentRouter = Router();
consentRouter.use(requireSession);

consentRouter.get("/privacy/notice-version", async (_req, res) => {
  try {
    const result = await pool.query(
      "SELECT version, notice_hash, published_at FROM privacy_notice_versions ORDER BY published_at DESC LIMIT 1"
    );
    if (!result.rowCount) return res.status(503).json({ error: { code: "NOTICE_UNAVAILABLE", message: "Privacy notice version is unavailable." } });
    const current = result.rows[0];
    return res.status(200).json({
      version: current.version,
      noticeHash: current.notice_hash,
      publishedAt: current.published_at,
      isDraft: current.version.startsWith("draft-")
    });
  } catch {
    return res.status(503).json({ error: { code: "NOTICE_UNAVAILABLE", message: "Privacy notice version is unavailable." } });
  }
});

const consentSchema = z.object({
  noticeVersion: z.string().min(1).max(64),
  consentType: z.enum(["privacy_notice_acknowledgement", "terms_acceptance", "marketing_opt_in"]),
  accepted: z.boolean(),
  source: z.enum(["android_app", "web", "support"]).default("android_app")
}).strict();

consentRouter.post("/privacy/consents", async (req, res) => {
  const parsed = consentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Consent details are invalid." } });
  try {
    const notice = await pool.query("SELECT version FROM privacy_notice_versions WHERE version = $1", [parsed.data.noticeVersion]);
    if (!notice.rowCount) return res.status(400).json({ error: { code: "NOTICE_VERSION_UNKNOWN", message: "The privacy notice version is not recognized." } });
    const result = await pool.query(
      `INSERT INTO user_privacy_consents (user_id, notice_version, consent_type, accepted, source)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, notice_version, consent_type)
       DO UPDATE SET accepted = EXCLUDED.accepted, recorded_at = NOW(), source = EXCLUDED.source
       RETURNING consent_type, accepted, recorded_at`,
      [res.locals.user.id, parsed.data.noticeVersion, parsed.data.consentType, parsed.data.accepted, parsed.data.source]
    );
    return res.status(200).json({ consent: result.rows[0] });
  } catch {
    return res.status(503).json({ error: { code: "CONSENT_UNAVAILABLE", message: "Consent could not be recorded." } });
  }
});

consentRouter.get("/privacy/consents", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT notice_version, consent_type, accepted, recorded_at, source
       FROM user_privacy_consents WHERE user_id = $1 ORDER BY recorded_at DESC`,
      [res.locals.user.id]
    );
    return res.status(200).json({ consents: result.rows });
  } catch {
    return res.status(503).json({ error: { code: "CONSENT_UNAVAILABLE", message: "Consent records are unavailable." } });
  }
});
