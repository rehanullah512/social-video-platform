import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app";
import { pool } from "./db/pool";

const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
const ownerEmail = `privacy-owner-${suffix}@example.test`;
const otherEmail = `privacy-other-${suffix}@example.test`;
const ownerUsername = `privacy_owner_${suffix}`;
const otherUsername = `privacy_other_${suffix}`;
const password = "Stage2-Privacy-Test-Password-2026";
let ownerToken = "";

describe("privacy and relationship controls", () => {
  it("updates profile visibility and supports block and mute controls", async () => {
    const owner = await request(app).post("/v1/auth/register").send({ email: ownerEmail, username: ownerUsername, password });
    const other = await request(app).post("/v1/auth/register").send({ email: otherEmail, username: otherUsername, password });
    expect(owner.status).toBe(201);
    expect(other.status).toBe(201);
    const login = await request(app).post("/v1/auth/login").send({ email: ownerEmail, password });
    expect(login.status).toBe(200);
    ownerToken = login.body.token as string;
    const auth = { Authorization: `Bearer ${ownerToken}` };

    const privacy = await request(app).patch("/v1/me/privacy").set(auth).send({ profileVisibility: "private" });
    expect(privacy.status).toBe(200);
    expect(privacy.body.profileVisibility).toBe("private");
    const readPrivacy = await request(app).get("/v1/me/privacy").set(auth);
    expect(readPrivacy.body.profileVisibility).toBe("private");

    const anonymousProfile = await request(app).get(`/v1/users/${ownerUsername}`);
    expect(anonymousProfile.status).toBe(403);
    const otherLogin = await request(app).post("/v1/auth/login").send({ email: otherEmail, password });
    const otherToken = otherLogin.body.token as string;
    const otherProfile = await request(app).get(`/v1/users/${ownerUsername}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(otherProfile.status).toBe(403);
    const followPrivate = await request(app).post(`/v1/users/${ownerUsername}/follow`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(followPrivate.status).toBe(200);
    const followedProfile = await request(app).get(`/v1/users/${ownerUsername}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(followedProfile.status).toBe(200);

    const block = await request(app).post(`/v1/blocks/${otherUsername}`).set(auth);
    expect(block.status).toBe(200);
    expect(block.body.blocked).toBe(true);
    const blockedFollow = await request(app).post(`/v1/users/${ownerUsername}/follow`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(blockedFollow.status).toBe(404);
    const blockedProfile = await request(app).get(`/v1/users/${ownerUsername}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(blockedProfile.status).toBe(404);
    const unblock = await request(app).delete(`/v1/blocks/${otherUsername}`).set(auth);
    expect(unblock.status).toBe(200);
    expect(unblock.body.blocked).toBe(false);

    const mute = await request(app).post(`/v1/mutes/${otherUsername}`).set(auth);
    expect(mute.status).toBe(200);
    expect(mute.body.muted).toBe(true);
    const unmute = await request(app).delete(`/v1/mutes/${otherUsername}`).set(auth);
    expect(unmute.status).toBe(200);
    expect(unmute.body.muted).toBe(false);
  });

  it("rejects invalid visibility and self block or mute", async () => {
    const invalid = await request(app).patch("/v1/me/privacy")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ profileVisibility: "friends-only" });
    expect(invalid.status).toBe(400);
    const selfBlock = await request(app).post(`/v1/blocks/${ownerUsername}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(selfBlock.status).toBe(400);
    const selfMute = await request(app).post(`/v1/mutes/${ownerUsername}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(selfMute.status).toBe(400);
  });
});

afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email = ANY($1::text[])", [[ownerEmail, otherEmail]]);
  await pool.end();
});
