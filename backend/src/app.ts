import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pool } from "./db/pool";
import { authRouter } from "./routes/auth";
import { usersRouter } from "./routes/users";
import { privacyRouter } from "./routes/privacy";
import { reportsRouter } from "./routes/reports";
import { postsRouter } from "./routes/posts";
import { mediaRouter } from "./routes/media";
import { accountRouter } from "./routes/account";
import { consentRouter } from "./routes/consent";

export const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN ?? "http://localhost:3000" }));
app.use(express.json({ limit: "1mb" }));

app.get("/health/live", (_req, res) => {
  res.status(200).json({ status: "ok", service: "social-video-platform-api" });
});

app.get("/health/ready", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({ status: "ready", database: "connected" });
  } catch {
    res.status(503).json({ status: "not_ready", database: "unavailable" });
  }
});

app.use("/v1/auth", authRouter);
app.use("/v1/users", usersRouter);
app.use("/v1", privacyRouter);
app.use("/v1", reportsRouter);
app.use("/v1", postsRouter);
app.use("/v1", mediaRouter);
app.use("/v1", accountRouter);
app.use("/v1", consentRouter);
app.use((_req, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } }));
