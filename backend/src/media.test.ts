import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app";
import { pool } from "./db/pool";

const email = `media-${randomUUID()}@example.test`;
const username = `media_user_${randomUUID().replace(/-/g, "").slice(0, 10)}`;
const password = "Stage2-Media-Test-Password-2026";
let token = "";

describe("private media upload API", () => {
  it("requires a session and validates upload declarations before storage access", async () => {
    const unauthenticated = await request(app).post("/v1/media/uploads").send({
      filename: "clip.mp4", contentType: "video/mp4", byteSize: 1024
    });
    expect(unauthenticated.status).toBe(401);

    const registration = await request(app).post("/v1/auth/register").send({ email, username, password });
    expect(registration.status).toBe(201);
    const login = await request(app).post("/v1/auth/login").send({ email, password });
    token = login.body.token as string;

    const invalidType = await request(app).post("/v1/media/uploads")
      .set("Authorization", `Bearer ${token}`)
      .send({ filename: "clip.exe", contentType: "application/x-msdownload", byteSize: 1024 });
    expect(invalidType.status).toBe(400);

    const invalidSize = await request(app).post("/v1/media/uploads")
      .set("Authorization", `Bearer ${token}`)
      .send({ filename: "clip.mp4", contentType: "video/mp4", byteSize: 300 * 1024 * 1024 });
    expect(invalidSize.status).toBe(400);

    const status = await request(app).get("/v1/media/not-a-uuid")
      .set("Authorization", `Bearer ${token}`);
    expect(status.status).toBe(400);
    const playback = await request(app).get(`/v1/media/${randomUUID()}/playback`)
      .set("Authorization", `Bearer ${token}`);
    expect(playback.status).toBe(503);
    expect(playback.body.error.code).toBe("MEDIA_STORAGE_NOT_CONFIGURED");
  });

  it("fails closed when no private object storage is configured", async () => {
    const response = await request(app).post("/v1/media/uploads")
      .set("Authorization", `Bearer ${token}`)
      .send({ filename: "clip.mp4", contentType: "video/mp4", byteSize: 1024 });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("MEDIA_STORAGE_NOT_CONFIGURED");
  });
});

afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email = $1", [email]);
  await pool.end();
});
