import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app";
import { pool } from "./db/pool";

const email = `stage2-${randomUUID()}@example.test`;

describe("authentication API", () => {
  const password = "Stage2-Strong-Test-Password-2026";

  it("registers, logs in, reads the current user and revokes the session", async () => {
    const registration = await request(app).post("/v1/auth/register").send({
      email,
      username: `user_${randomUUID().replace(/-/g, "").slice(0, 12)}`,
      displayName: "Stage 2 Test",
      password
    });
    expect(registration.status).toBe(201);
    expect(registration.body.user.email).toBe(email);
    expect(registration.body.user).not.toHaveProperty("password_hash");

    const login = await request(app).post("/v1/auth/login").send({ email, password });
    expect(login.status).toBe(200);
    expect(typeof login.body.token).toBe("string");
    expect(login.body.token.length).toBeGreaterThanOrEqual(40);

    const me = await request(app).get("/v1/auth/me").set("Authorization", `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(email);

    const accountExport = await request(app)
      .get("/v1/account/export")
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(accountExport.status).toBe(200);
    expect(accountExport.body.profile.email).toBe(email);
    expect(accountExport.body.profile).not.toHaveProperty("password_hash");
    expect(accountExport.body).not.toHaveProperty("token");

    const notice = await request(app).get("/v1/privacy/notice-version")
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(notice.status).toBe(200);
    expect(notice.body.isDraft).toBe(true);
    const consent = await request(app).post("/v1/privacy/consents")
      .set("Authorization", `Bearer ${login.body.token}`)
      .send({
        noticeVersion: notice.body.version,
        consentType: "privacy_notice_acknowledgement",
        accepted: true,
        source: "android_app"
      });
    expect(consent.status).toBe(200);
    expect(consent.body.consent.accepted).toBe(true);
    const consents = await request(app).get("/v1/privacy/consents")
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(consents.status).toBe(200);
    expect(consents.body.consents).toHaveLength(1);

    const profile = await request(app)
      .patch("/v1/auth/me")
      .set("Authorization", `Bearer ${login.body.token}`)
      .send({ displayName: "Updated Stage 2 Tester" });
    expect(profile.status).toBe(200);
    expect(profile.body.user.display_name).toBe("Updated Stage 2 Tester");

    const refreshedMe = await request(app)
      .get("/v1/auth/me")
      .set("Authorization", `Bearer ${login.body.token}`);
    expect(refreshedMe.body.user.display_name).toBe("Updated Stage 2 Tester");

    const logout = await request(app).post("/v1/auth/logout").set("Authorization", `Bearer ${login.body.token}`);
    expect(logout.status).toBe(204);

    const afterLogout = await request(app).get("/v1/auth/me").set("Authorization", `Bearer ${login.body.token}`);
    expect(afterLogout.status).toBe(401);
  });

  it("returns the same credential error for unknown accounts and incorrect passwords", async () => {
    const unknown = await request(app).post("/v1/auth/login").send({
      email: `missing-${randomUUID()}@example.test`,
      password
    });
    const incorrect = await request(app).post("/v1/auth/login").send({
      email,
      password: "Different-Strong-Password-2026"
    });
    expect(unknown.status).toBe(401);
    expect(incorrect.status).toBe(401);
    expect(unknown.body.error).toEqual(incorrect.body.error);
  });

  it("rejects a weak password before database access", async () => {
    const response = await request(app).post("/v1/auth/register").send({ email, password: "weak" });
    expect(response.status).toBe(400);
  });
});

afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email = $1", [email]);
  await pool.end();
});
