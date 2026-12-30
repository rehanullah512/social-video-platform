import { describe, expect, it } from "vitest";
import { envSchema } from "./env";

describe("environment configuration", () => {
  it("accepts a valid configuration", () => {
    const result = envSchema.safeParse({
      NODE_ENV: "test",
      PORT: "4000",
      DATABASE_URL: "postgresql://user:password@localhost:5432/app",
      CORS_ORIGIN: "http://localhost:3000"
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid port", () => {
    const result = envSchema.safeParse({
      NODE_ENV: "test",
      PORT: "70000",
      DATABASE_URL: "postgresql://user:password@localhost:5432/app",
      CORS_ORIGIN: "http://localhost:3000"
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid database URL", () => {
    const result = envSchema.safeParse({
      NODE_ENV: "test",
      PORT: "4000",
      DATABASE_URL: "not-a-url",
      CORS_ORIGIN: "http://localhost:3000"
    });
    expect(result.success).toBe(false);
  });
});
