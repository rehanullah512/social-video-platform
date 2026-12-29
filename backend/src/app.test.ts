import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app";
import { pool } from "./db/pool";

describe("API foundation", () => {
  it("returns liveness status", async () => {
    const response = await request(app).get("/health/live");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });
  it("confirms PostgreSQL readiness", async () => {
    const response = await request(app).get("/health/ready");
    expect(response.status).toBe(200);
    expect(response.body.database).toBe("connected");
  });

  it("returns a structured 404 for unknown routes", async () => {
    const response = await request(app).get("/not-a-route");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
afterAll(async () => { await pool.end(); });
