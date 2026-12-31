import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool";
import { requireSession } from "../middleware/require-session";
import { deleteObject, inspectObject, signPlayback, signUpload, storageReady } from "../services/object-storage";

export const mediaRouter = Router();
mediaRouter.use(requireSession);

const uploadSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.enum(["video/mp4", "video/webm", "video/quicktime"]),
  byteSize: z.number().int().min(1024).max(250 * 1024 * 1024)
}).strict();

mediaRouter.post("/media/uploads", async (req, res) => {
  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: "INVALID_UPLOAD", message: "Only supported video files up to 250 MB can be uploaded." } });
  if (!storageReady) return res.status(503).json({ error: { code: "MEDIA_STORAGE_NOT_CONFIGURED", message: "Media upload service is not configured yet." } });
  const objectKey = `quarantine/${res.locals.user.id}/${randomUUID()}`;
  try {
    const uploadUrl = await signUpload(objectKey, parsed.data.contentType, parsed.data.byteSize);
    const created = await pool.query(
      `INSERT INTO media_assets (owner_id, object_key, original_filename, declared_mime_type, byte_size, status)
       VALUES ($1, $2, $3, $4, $5, 'uploading')
       RETURNING id, status, byte_size, created_at`,
      [res.locals.user.id, objectKey, parsed.data.filename, parsed.data.contentType, parsed.data.byteSize]
    );
    return res.status(201).json({
      media: created.rows[0],
      upload: { method: "PUT", url: uploadUrl, expiresInSeconds: 300, headers: { "Content-Type": parsed.data.contentType } }
    });
  } catch {
    return res.status(503).json({ error: { code: "UPLOAD_INIT_FAILED", message: "Upload could not be initialized." } });
  }
});

mediaRouter.post("/media/:mediaId/complete", async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.mediaId);
  if (!id.success) return res.status(400).json({ error: { code: "INVALID_MEDIA_ID", message: "Media id is invalid." } });
  if (!storageReady) return res.status(503).json({ error: { code: "MEDIA_STORAGE_NOT_CONFIGURED", message: "Media upload service is not configured yet." } });
  try {
    const asset = await pool.query(
      "SELECT id, object_key, declared_mime_type, byte_size FROM media_assets WHERE id = $1 AND owner_id = $2 AND status = 'uploading' AND created_at > NOW() - INTERVAL '1 hour'",
      [id.data, res.locals.user.id]
    );
    if (!asset.rowCount) return res.status(404).json({ error: { code: "UPLOAD_NOT_FOUND", message: "Active upload was not found." } });
    const head = await inspectObject(asset.rows[0].object_key as string);
    if (head.ContentLength !== Number(asset.rows[0].byte_size) || head.ContentType !== asset.rows[0].declared_mime_type) {
      return res.status(400).json({ error: { code: "UPLOAD_MISMATCH", message: "Uploaded file does not match the declared size and type." } });
    }
    const result = await pool.query(
      "UPDATE media_assets SET status = 'quarantined', updated_at = NOW() WHERE id = $1 AND owner_id = $2 RETURNING id, status, byte_size",
      [id.data, res.locals.user.id]
    );
    return res.status(200).json({ media: result.rows[0], message: "Upload received and quarantined for validation." });
  } catch {
    return res.status(503).json({ error: { code: "UPLOAD_VERIFY_FAILED", message: "Uploaded object could not be verified." } });
  }
});

mediaRouter.get("/media/:mediaId/playback", async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.mediaId);
  if (!id.success) return res.status(400).json({ error: { code: "INVALID_MEDIA_ID", message: "Media id is invalid." } });
  if (!storageReady) return res.status(503).json({ error: { code: "MEDIA_STORAGE_NOT_CONFIGURED", message: "Media storage is not configured." } });
  try {
    const result = await pool.query(
      `SELECT m.object_key
       FROM media_assets m
       LEFT JOIN creator_posts p ON p.media_asset_id = m.id AND p.status = 'published'
       LEFT JOIN users u ON u.id = p.owner_id
       WHERE m.id = $1 AND m.status = 'ready'
         AND (
           m.owner_id = $2
           OR (
             p.id IS NOT NULL
             AND (
               p.owner_id = $2
               OR (p.visibility = 'public' AND u.profile_visibility = 'public')
               OR (p.visibility = 'followers' AND EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = $2 AND f.following_id = p.owner_id))
               OR (u.profile_visibility = 'private' AND p.visibility <> 'private' AND EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = $2 AND f.following_id = p.owner_id))
             )
           )
         )
         AND NOT EXISTS (
           SELECT 1 FROM creator_posts blocked_post
           JOIN user_blocks b ON (b.blocker_id = $2 AND b.blocked_id = blocked_post.owner_id)
                             OR (b.blocker_id = blocked_post.owner_id AND b.blocked_id = $2)
           WHERE blocked_post.media_asset_id = m.id
         )
       LIMIT 1`,
      [id.data, res.locals.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: { code: "MEDIA_NOT_FOUND", message: "Media asset not found or access is not permitted." } });
    const url = await signPlayback(result.rows[0].object_key as string);
    return res.status(200).json({ playbackUrl: url, expiresInSeconds: 300 });
  } catch {
    return res.status(503).json({ error: { code: "PLAYBACK_UNAVAILABLE", message: "Playback is temporarily unavailable." } });
  }
});

mediaRouter.get("/media/:mediaId", async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.mediaId);
  if (!id.success) return res.status(400).json({ error: { code: "INVALID_MEDIA_ID", message: "Media id is invalid." } });
  try {
    const result = await pool.query(
      "SELECT id, declared_mime_type, detected_mime_type, byte_size, duration_ms, width, height, status, rejection_reason, created_at, updated_at FROM media_assets WHERE id = $1 AND owner_id = $2",
      [id.data, res.locals.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: { code: "MEDIA_NOT_FOUND", message: "Media asset not found." } });
    return res.status(200).json({ media: result.rows[0] });
  } catch {
    return res.status(503).json({ error: { code: "MEDIA_STATUS_UNAVAILABLE", message: "Media status is unavailable." } });
  }
});

mediaRouter.delete("/media/:mediaId", async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.mediaId);
  if (!id.success) return res.status(400).json({ error: { code: "INVALID_MEDIA_ID", message: "Media id is invalid." } });
  if (!storageReady) return res.status(503).json({ error: { code: "MEDIA_STORAGE_NOT_CONFIGURED", message: "Media storage is not configured." } });
  try {
    const asset = await pool.query(
      "SELECT id, object_key FROM media_assets WHERE id = $1 AND owner_id = $2 AND status <> 'deleted'",
      [id.data, res.locals.user.id]
    );
    if (!asset.rowCount) return res.status(404).json({ error: { code: "MEDIA_NOT_FOUND", message: "Media asset not found." } });
    await pool.query("UPDATE media_assets SET status = 'deleted', updated_at = NOW() WHERE id = $1", [id.data]);
    await deleteObject(asset.rows[0].object_key as string);
    return res.status(200).json({ deleted: true });
  } catch {
    return res.status(503).json({ error: { code: "MEDIA_DELETE_FAILED", message: "Media asset could not be deleted." } });
  }
});
