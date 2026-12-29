import { env } from "./config/env";
import { app } from "./app";
import { pool } from "./db/pool";

const server = app.listen(env.PORT, () => console.log(`API listening on port ${env.PORT} (${env.NODE_ENV})`));

const shutdown = (signal: string) => {
  console.log(`${signal} received; shutting down`);
  server.close(() => { void pool.end().finally(() => process.exit(0)); });
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
