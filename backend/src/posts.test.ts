import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app";
import { pool } from "./db/pool";

const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
const creatorEmail = `feed-creator-${suffix}@example.test`;
const followerEmail = `feed-follower-${suffix}@example.test`;
const outsiderEmail = `feed-outsider-${suffix}@example.test`;
const moderatorEmail = `feed-mod-${suffix}@example.test`;
const creatorUsername = `feed_creator_${suffix}`;
const followerUsername = `feed_follower_${suffix}`;
const outsiderUsername = `feed_outsider_${suffix}`;
const moderatorUsername = `feed_mod_${suffix}`;
const password = "Stage2-Feed-Test-Password-2026";
let creatorId = "";

describe("creator posts and chronological feed", () => {
  it("publishes owned ready media, paginates and respects follows, mutes and blocks", async () => {
    for (const [email, username] of [
      [creatorEmail, creatorUsername],
      [followerEmail, followerUsername],
      [outsiderEmail, outsiderUsername],
      [moderatorEmail, moderatorUsername],
    ]) {
      const response = await request(app).post("/v1/auth/register").send({ email, username, password });
      expect(response.status).toBe(201);
    }
    const creator = await pool.query("SELECT id FROM users WHERE email = $1", [creatorEmail]);
    creatorId = creator.rows[0].id as string;
    await pool.query("UPDATE users SET profile_visibility = 'private' WHERE id = $1", [creatorId]);
    const mediaOne = await pool.query(
      `INSERT INTO media_assets (owner_id, object_key, declared_mime_type, byte_size, status)
       VALUES ($1, $2, 'video/mp4', 1024, 'ready') RETURNING id`,
      [creatorId, `test/${suffix}/one.mp4`]
    );
    const mediaTwo = await pool.query(
      `INSERT INTO media_assets (owner_id, object_key, declared_mime_type, byte_size, status)
       VALUES ($1, $2, 'video/mp4', 2048, 'ready') RETURNING id`,
      [creatorId, `test/${suffix}/two.mp4`]
    );

    await pool.query("UPDATE users SET account_role = 'moderator' WHERE email = $1", [moderatorEmail]);
    const creatorLogin = await request(app).post("/v1/auth/login").send({ email: creatorEmail, password });
    const followerLogin = await request(app).post("/v1/auth/login").send({ email: followerEmail, password });
    const outsiderLogin = await request(app).post("/v1/auth/login").send({ email: outsiderEmail, password });
    const moderatorLogin = await request(app).post("/v1/auth/login").send({ email: moderatorEmail, password });
    const creatorToken = creatorLogin.body.token as string;
    const followerToken = followerLogin.body.token as string;
    const outsiderToken = outsiderLogin.body.token as string;
    const moderatorToken = moderatorLogin.body.token as string;

    const createOne = await request(app).post("/v1/posts").set("Authorization", `Bearer ${creatorToken}`)
      .send({ mediaAssetId: mediaOne.rows[0].id, caption: "First feed post" });
    const createTwo = await request(app).post("/v1/posts").set("Authorization", `Bearer ${creatorToken}`)
      .send({ mediaAssetId: mediaTwo.rows[0].id, caption: "Second feed post" });
    expect(createOne.status).toBe(201);
    expect(createTwo.status).toBe(201);

    const contentReport = await request(app).post(`/v1/reports/posts/${createOne.body.post.id}`)
      .set("Authorization", `Bearer ${outsiderToken}`)
      .send({ category: "spam", details: "Test content report." });
    expect(contentReport.status).toBe(201);
    const contentQueue = await request(app).get("/v1/moderation/content-reports")
      .set("Authorization", `Bearer ${moderatorToken}`);
    expect(contentQueue.status).toBe(200);
    expect(contentQueue.body.reports.some((item: { id: string }) => item.id === contentReport.body.report.id)).toBe(true);

    const outsiderFeed = await request(app).get("/v1/feed").set("Authorization", `Bearer ${outsiderToken}`);
    expect(outsiderFeed.status).toBe(200);
    expect(outsiderFeed.body.posts).toHaveLength(0);

    await request(app).post(`/v1/users/${creatorUsername}/follow`).set("Authorization", `Bearer ${followerToken}`);
    const firstPage = await request(app).get("/v1/feed?limit=1").set("Authorization", `Bearer ${followerToken}`);
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.posts).toHaveLength(1);
    expect(firstPage.body.nextCursor).toBeTruthy();
    const secondPage = await request(app).get(`/v1/feed?limit=1&cursor=${encodeURIComponent(firstPage.body.nextCursor)}`)
      .set("Authorization", `Bearer ${followerToken}`);
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.posts).toHaveLength(1);
    expect(secondPage.body.posts[0].id).not.toBe(firstPage.body.posts[0].id);

    const postId = firstPage.body.posts[0].id as string;
    const like = await request(app).post(`/v1/posts/${postId}/like`).set("Authorization", `Bearer ${followerToken}`);
    expect(like.status).toBe(200);
    const unlike = await request(app).delete(`/v1/posts/${postId}/like`).set("Authorization", `Bearer ${followerToken}`);
    expect(unlike.status).toBe(200);

    await request(app).post(`/v1/mutes/${creatorUsername}`).set("Authorization", `Bearer ${followerToken}`);
    const mutedFeed = await request(app).get("/v1/feed").set("Authorization", `Bearer ${followerToken}`);
    expect(mutedFeed.body.posts).toHaveLength(0);
    await request(app).delete(`/v1/mutes/${creatorUsername}`).set("Authorization", `Bearer ${followerToken}`);

    await request(app).post(`/v1/blocks/${creatorUsername}`).set("Authorization", `Bearer ${followerToken}`);
    const blockedFeed = await request(app).get("/v1/feed").set("Authorization", `Bearer ${followerToken}`);
    expect(blockedFeed.body.posts).toHaveLength(0);

    const moderation = await request(app).patch(`/v1/moderation/content-reports/${contentReport.body.report.id}`)
      .set("Authorization", `Bearer ${moderatorToken}`)
      .send({ status: "actioned", reason: "Test post removal." });
    expect(moderation.status).toBe(200);
    const removedPost = await pool.query("SELECT status FROM creator_posts WHERE id = $1", [createOne.body.post.id]);
    expect(removedPost.rows[0].status).toBe("removed");
  });

  it("rejects invalid feed cursors and media not owned or ready", async () => {
    const login = await request(app).post("/v1/auth/login").send({ email: creatorEmail, password });
    const token = login.body.token as string;
    const invalidCursor = await request(app).get("/v1/feed?cursor=not-a-cursor").set("Authorization", `Bearer ${token}`);
    expect(invalidCursor.status).toBe(400);
    const invalidPost = await request(app).post("/v1/posts").set("Authorization", `Bearer ${token}`)
      .send({ mediaAssetId: randomUUID(), caption: "No asset" });
    expect(invalidPost.status).toBe(404);
  });
});

afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email = ANY($1::text[])", [[creatorEmail, followerEmail, outsiderEmail, moderatorEmail]]);
  await pool.end();
});
