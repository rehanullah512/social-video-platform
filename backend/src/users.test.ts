import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app";
import { pool } from "./db/pool";

const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
const followerEmail = `follower-${suffix}@example.test`;
const creatorEmail = `creator-${suffix}@example.test`;
const followerUsername = `follower_${suffix}`;
const creatorUsername = `creator_${suffix}`;
const password = "Stage2-Strong-Test-Password-2026";
let followerToken = "";

describe("creator profile and follow API", () => {
  it("supports public profiles and authenticated, idempotent follow/unfollow", async () => {
    const followerRegistration = await request(app).post("/v1/auth/register").send({
      email: followerEmail, username: followerUsername, displayName: "Follower", password
    });
    const creatorRegistration = await request(app).post("/v1/auth/register").send({
      email: creatorEmail, username: creatorUsername, displayName: "Creator", password
    });
    expect(followerRegistration.status).toBe(201);
    expect(creatorRegistration.status).toBe(201);

    const login = await request(app).post("/v1/auth/login").send({ email: followerEmail, password });
    expect(login.status).toBe(200);
    followerToken = login.body.token as string;

    const publicProfile = await request(app).get(`/v1/users/${creatorUsername}`);
    expect(publicProfile.status).toBe(200);
    expect(publicProfile.body.user.username).toBe(creatorUsername);
    expect(publicProfile.body.user.follower_count).toBe(0);

    const unauthorized = await request(app).post(`/v1/users/${creatorUsername}/follow`);
    expect(unauthorized.status).toBe(401);

    const follow = () => request(app)
      .post(`/v1/users/${creatorUsername}/follow`)
      .set("Authorization", `Bearer ${followerToken}`);
    const firstFollow = await follow();
    expect(firstFollow.status).toBe(200);
    expect(firstFollow.body).toEqual({ following: true, followerCount: 1 });

    const duplicateFollow = await follow();
    expect(duplicateFollow.status).toBe(200);
    expect(duplicateFollow.body).toEqual({ following: true, followerCount: 1 });

    const followStatus = await request(app)
      .get(`/v1/users/${creatorUsername}/follow`)
      .set("Authorization", `Bearer ${followerToken}`);
    expect(followStatus.status).toBe(200);
    expect(followStatus.body).toEqual({ following: true });

    const updatedProfile = await request(app).get(`/v1/users/${creatorUsername}`);
    expect(updatedProfile.body.user.follower_count).toBe(1);

    const selfFollow = await request(app)
      .post(`/v1/users/${followerUsername}/follow`)
      .set("Authorization", `Bearer ${followerToken}`);
    expect(selfFollow.status).toBe(400);
    expect(selfFollow.body.error.code).toBe("SELF_FOLLOW_NOT_ALLOWED");

    const unfollow = () => request(app)
      .delete(`/v1/users/${creatorUsername}/follow`)
      .set("Authorization", `Bearer ${followerToken}`);
    const firstUnfollow = await unfollow();
    expect(firstUnfollow.status).toBe(200);
    expect(firstUnfollow.body).toEqual({ following: false, followerCount: 0 });

    const duplicateUnfollow = await unfollow();
    expect(duplicateUnfollow.status).toBe(200);
    expect(duplicateUnfollow.body).toEqual({ following: false, followerCount: 0 });
  });

  it("returns not found for unknown creator profiles and follow targets", async () => {
    const missingProfile = await request(app).get("/v1/users/no_such_creator_123");
    expect(missingProfile.status).toBe(404);
    const missingFollow = await request(app)
      .post("/v1/users/no_such_creator_123/follow")
      .set("Authorization", `Bearer ${followerToken}`);
    expect(missingFollow.status).toBe(404);
  });
});

afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email = ANY($1::text[])", [[followerEmail, creatorEmail]]);
  await pool.end();
});
