import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { pool } from "../db/pool";

export const authRouter = Router();
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const authAttemptLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });
const passwordSchema = z.string().min(12).max(128);
const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_.]+$/).optional(),
  displayName: z.string().trim().min(1).max(80).optional(),
  password: passwordSchema
}).strict();
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: passwordSchema
}).strict();
const profileUpdateSchema = z.object({
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_.]+$/).optional(),
  displayName: z.string().trim().min(1).max(80).optional()
}).strict().refine((value) => Object.keys(value).length > 0);

function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${salt.toString("base64")}$${derived.toString("base64")}`;
}

function verifyPassword(password: string, encoded: string): boolean {
  const [algorithm, cost, saltText, hashText] = encoded.split("$");
  if (algorithm !== "scrypt" || cost !== "16384" || !saltText || !hashText) return false;
  try {
    const expected = Buffer.from(hashText, "base64");
    const actual = scryptSync(password, Buffer.from(saltText, "base64"), expected.length, { N: 16384, r: 8, p: 1 });
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

const DUMMY_PASSWORD_HASH = hashPassword(randomBytes(32).toString("hex"));

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function bearerToken(req: Request): string | null {
  const value = req.header("authorization");
  if (!value) return null;
  const match = /^Bearer ([A-Za-z0-9_-]{40,100})$/.exec(value);
  return match?.[1] ?? null;
}

async function requireSession(req: Request, res: Response, next: NextFunction) {
  const token = bearerToken(req);
  if (!token) return res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "A valid bearer token is required." } });
  try {
    const result = await pool.query(
      `SELECT u.id, u.email, u.username, u.display_name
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

authRouter.post("/register", authAttemptLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Check the registration fields and password requirements." } });
  const email = parsed.data.email.toLowerCase();
  const passwordHash = hashPassword(parsed.data.password);
  try {
    const result = await pool.query(
      `INSERT INTO users (email, username, display_name, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, username, display_name, created_at`,
      [email, parsed.data.username?.toLowerCase() ?? null, parsed.data.displayName ?? null, passwordHash]
    );
    return res.status(201).json({ user: result.rows[0] });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return res.status(409).json({ error: { code: "ACCOUNT_EXISTS", message: "An account with those details already exists." } });
    }
    return res.status(503).json({ error: { code: "REGISTRATION_UNAVAILABLE", message: "Registration is temporarily unavailable." } });
  }
});

authRouter.post("/login", authAttemptLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "A valid email and password are required." } });
  try {
    const result = await pool.query(
      "SELECT id, email, username, display_name, password_hash FROM users WHERE lower(email) = $1 LIMIT 1",
      [parsed.data.email.toLowerCase()]
    );
    const user = result.rows[0];
    const storedHash = typeof user?.password_hash === "string" ? user.password_hash : DUMMY_PASSWORD_HASH;
    const passwordValid = verifyPassword(parsed.data.password, storedHash);
    if (!user || !passwordValid) {
      return res.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } });
    }
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await pool.query(
      "INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
      [user.id, tokenHash(token), expiresAt]
    );
    return res.status(200).json({
      token,
      tokenType: "Bearer",
      expiresAt: expiresAt.toISOString(),
      user: { id: user.id, email: user.email, username: user.username, display_name: user.display_name }
    });
  } catch {
    return res.status(503).json({ error: { code: "LOGIN_UNAVAILABLE", message: "Login is temporarily unavailable." } });
  }
});

authRouter.get("/me", requireSession, (_req, res) => res.status(200).json({ user: res.locals.user }));

authRouter.patch("/me", requireSession, async (req, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Provide a valid username or display name." } });
  }
  try {
    const result = await pool.query(
      `UPDATE users
       SET username = COALESCE($1, username),
           display_name = COALESCE($2, display_name),
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, email, username, display_name, created_at, updated_at`,
      [parsed.data.username?.toLowerCase() ?? null, parsed.data.displayName ?? null, res.locals.user.id]
    );
    return res.status(200).json({ user: result.rows[0] });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return res.status(409).json({ error: { code: "USERNAME_TAKEN", message: "That username is already in use." } });
    }
    return res.status(503).json({ error: { code: "PROFILE_UPDATE_UNAVAILABLE", message: "Profile update is temporarily unavailable." } });
  }
});

authRouter.post("/logout", requireSession, async (_req, res) => {
  try {
    await pool.query("UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL", [res.locals.sessionTokenHash]);
    return res.status(204).send();
  } catch {
    return res.status(503).json({ error: { code: "LOGOUT_UNAVAILABLE", message: "Logout is temporarily unavailable." } });
  }
});
