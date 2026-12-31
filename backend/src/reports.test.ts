import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app";
import { pool } from "./db/pool";

const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
const reporterEmail = `reporter-${suffix}@example.test`;
const targetEmail = `reported-${suffix}@example.test`;
const moderatorEmail = `moderator-${suffix}@example.test`;
const reporterUsername = `reporter_${suffix}`;
const targetUsername = `reported_${suffix}`;
const moderatorUsername = `moderator_${suffix}`;
const password = "Stage2-Moderation-Test-Password-2026";

describe("user reporting and moderation API", () => {
  it("submits reports, protects the queue and records moderation decisions and appeals", async () => {
    for (const [email, username] of [
      [reporterEmail, reporterUsername],
      [targetEmail, targetUsername],
      [moderatorEmail, moderatorUsername],
    ]) {
      const registration = await request(app).post("/v1/auth/register").send({ email, username, password });
      expect(registration.status).toBe(201);
    }
    await pool.query("UPDATE users SET account_role = 'moderator' WHERE email = $1", [moderatorEmail]);

    const reporterLogin = await request(app).post("/v1/auth/login").send({ email: reporterEmail, password });
    const targetLogin = await request(app).post("/v1/auth/login").send({ email: targetEmail, password });
    const moderatorLogin = await request(app).post("/v1/auth/login").send({ email: moderatorEmail, password });
    const reporterToken = reporterLogin.body.token as string;
    const targetToken = targetLogin.body.token as string;
    const moderatorToken = moderatorLogin.body.token as string;

    const report = await request(app).post(`/v1/reports/users/${targetUsername}`)
      .set("Authorization", `Bearer ${reporterToken}`)
      .send({ category: "harassment", details: "Test report for moderation workflow." });
    expect(report.status).toBe(201);
    const reportId = report.body.report.id as string;

    const deniedQueue = await request(app).get("/v1/moderation/reports")
      .set("Authorization", `Bearer ${reporterToken}`);
    expect(deniedQueue.status).toBe(403);

    const queue = await request(app).get("/v1/moderation/reports")
      .set("Authorization", `Bearer ${moderatorToken}`);
    expect(queue.status).toBe(200);
    expect(queue.body.reports.some((item: { id: string }) => item.id === reportId)).toBe(true);

    const decision = await request(app).patch(`/v1/moderation/reports/${reportId}`)
      .set("Authorization", `Bearer ${moderatorToken}`)
      .send({ status: "actioned", reason: "Test moderation decision." });
    expect(decision.status).toBe(200);
    expect(decision.body.report.status).toBe("actioned");

    const appeal = await request(app).post(`/v1/moderation/reports/${reportId}/appeal`)
      .set("Authorization", `Bearer ${targetToken}`)
      .send({ details: "I am submitting this appeal for the test moderation decision." });
    expect(appeal.status).toBe(201);
    expect(appeal.body.appeal.status).toBe("pending");
  });
});

afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email = ANY($1::text[])", [[reporterEmail, targetEmail, moderatorEmail]]);
  await pool.end();
});
