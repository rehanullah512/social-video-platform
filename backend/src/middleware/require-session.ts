import { createHash } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { pool } from "../db/pool";

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function bearerToken(req: Request): string | null {
  const value = req.header("authorization");
  if (!value) return null;
  const match = /^Bearer ([A-Za-z0-9_-]{40,100})$/.exec(value);
  return match?.[1] ?? null;
}

export async function requireSession(req: Request, res: Response, next: NextFunction) {
  const token = bearerToken(req);
  if (!token) return res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "A valid bearer token is required." } });
  try {
    const result = await pool.query(
      `SELECT u.id, u.email, u.username, u.display_name, u.account_role
       FROM user_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()`,
      [tokenHash(token)]
    );
    if (!result.rowCount) return res.status(401).json({ error: { code: "SESSION_INVALID", message: "Session is invalid or expired." } });
    res.locals.user = result.rows[0];
    res.locals.sessionTokenHash = tokenHash(token);
    return next();
  } catch {
    return res.status(503).json({ error: { code: "AUTH_UNAVAILABLE", message: "Authentication service is temporarily unavailable." } });
  }
}
