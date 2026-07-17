import { describe, expect, it } from "vitest";
import { envSchema } from "./env";

describe("environment validation", () => {
  it("keeps development configuration optional", () => {
    expect(envSchema.safeParse({ NODE_ENV: "development" }).success).toBe(true);
  });

  it("requires production database and auth configuration", () => {
    expect(envSchema.safeParse({ NODE_ENV: "production" }).success).toBe(false);
    expect(
      envSchema.safeParse({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:password@example.com/app",
        DIRECT_URL: "postgresql://user:password@direct.example.com/app",
        AUTH_URL: "https://example.com",
        AUTH_SECRET: "a-production-secret-that-is-long-enough",
      }).success,
    ).toBe(true);
  });

  it("enforces paired Google OAuth credentials", () => {
    expect(
      envSchema.safeParse({
        NODE_ENV: "development",
        AUTH_GOOGLE_ID: "client-id",
      }).success,
    ).toBe(false);
  });
});
