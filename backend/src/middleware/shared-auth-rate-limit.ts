import { createHash } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { pool } from "../db/pool";
import { env } from "../config/env";

const WINDOW_MINUTES = 15;
const MAX_ATTEMPTS = env.NODE_ENV === "test" ? 1000 : 10;

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function sharedAuthAttemptLimit(scope: "register" | "login") {
  return async (req: Request, res: Response, next: NextFunction) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const subjects = [
      digest(`ip:${req.ip ?? "unknown"}`),
      ...(email ? [digest(`email:${email}`)] : [])
    ];
    try {
      const result = await pool.query(
        `WITH cleanup AS (
           DELETE FROM auth_rate_limits WHERE window_started_at < NOW() - INTERVAL '1 day'
         )
         INSERT INTO auth_rate_limits (scope, subject_hash, window_started_at, request_count)
         SELECT $1, subject_hash, NOW(), 1 FROM unnest($2::text[]) AS subjects(subject_hash)
         ON CONFLICT (scope, subject_hash) DO UPDATE
         SET request_count = CASE
               WHEN auth_rate_limits.window_started_at <= NOW() - ($3::text || ' minutes')::interval THEN 1
               ELSE auth_rate_limits.request_count + 1
             END,
             window_started_at = CASE
               WHEN auth_rate_limits.window_started_at <= NOW() - ($3::text || ' minutes')::interval THEN NOW()
               ELSE auth_rate_limits.window_started_at
             END
         RETURNING request_count`,
        [scope, subjects, WINDOW_MINUTES]
      );
      if (result.rows.some((row) => Number(row.request_count) > MAX_ATTEMPTS)) {
        return res.status(429).json({
          error: { code: "AUTH_RATE_LIMITED", message: "Too many attempts. Try again in 15 minutes." }
        });
      }
      return next();
    } catch {
      return res.status(503).json({
        error: { code: "AUTH_RATE_LIMIT_UNAVAILABLE", message: "Authentication service is temporarily unavailable." }
      });
    }
  };
}
