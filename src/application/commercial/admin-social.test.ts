import { describe, expect, it } from "vitest";
import {
  assertAdminPermission,
  permissionForAdminAction,
  safeUsageSummary,
} from "./billing-admin";
import {
  adminActionSchema,
  socialActionSchema,
  socialPostSchema,
  socialReportSchema,
} from "@/lib/contracts/commercial-social";

describe("admin RBAC and privacy-safe summaries", () => {
  it("grants only role-specific permissions", () => {
    expect(() => assertAdminPermission("ADMIN", "audit.read")).not.toThrow();
    expect(() => assertAdminPermission("SUPPORT", "moderation.write")).toThrow(/denied/);
    expect(() => assertAdminPermission("MODERATOR", "users.read")).toThrow(/denied/);
    expect(() => assertAdminPermission("USER", "health.read")).toThrow(/role required/);
  });

  it("maps write actions to explicit permissions", () => {
    expect(permissionForAdminAction("announcement.publish")).toBe("announcements.write");
    expect(permissionForAdminAction("moderation.resolve")).toBe("moderation.write");
  });

  it("validates announcement and moderation commands", () => {
    expect(adminActionSchema.safeParse({
      action: "announcement.publish", title: "Service", body: "Scheduled maintenance",
    }).success).toBe(true);
    expect(adminActionSchema.safeParse({
      action: "moderation.resolve", reportId: "not-a-cuid", resolution: "CONTENT_REMOVED",
    }).success).toBe(false);
  });

  it("aggregates usage without wellness text or prompts", () => {
    expect(safeUsageSummary([
      { feature: "coach", totalTokens: 10, status: "success" },
      { feature: "coach", totalTokens: 4, status: "error" },
    ])).toEqual([{ feature: "coach", requests: 2, tokens: 14, errors: 1 }]);
  });
});

describe("social contracts", () => {
  it("defaults new posts to followers visibility", () => {
    expect(socialPostSchema.parse({ body: "A useful recipe" })).toMatchObject({
      visibility: "FOLLOWERS",
      shareType: "TEXT",
    });
  });

  it("bounds post and report content", () => {
    expect(socialPostSchema.safeParse({ body: "x".repeat(2001) }).success).toBe(false);
    expect(socialReportSchema.safeParse({
      targetType: "POST",
      targetId: "post-1",
      reason: "SPAM",
      details: "x".repeat(501),
    }).success).toBe(false);
  });

  it("requires typed follow, block, report, and post actions", () => {
    expect(socialActionSchema.safeParse({ action: "unknown" }).success).toBe(false);
    expect(socialActionSchema.safeParse({
      action: "report",
      report: { targetType: "POST", targetId: "post-1", reason: "HARASSMENT" },
    }).success).toBe(true);
  });
});
