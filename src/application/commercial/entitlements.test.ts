import { describe, expect, it } from "vitest";
import {
  consumeFeature,
  decideFeatureAccess,
  getFeatureFlags,
  MemoryEntitlementSource,
  monthlyPeriodKey,
} from "./entitlements";
import { MemoryBillingProjection, projectBillingWebhook } from "./billing-admin";

describe("commercial feature flags and entitlements", () => {
  it("defaults credential-dependent features off in production", () => {
    const flags = getFeatureFlags({ NODE_ENV: "production" });
    expect(flags.billing).toBe(false);
    expect(flags.foodRecognition).toBe(false);
    expect(flags.barcodeLookup).toBe(false);
    expect(flags.voiceCoach).toBe(false);
    expect(flags.voiceEmotion).toBe(false);
    expect(flags.social).toBe(false);
  });

  it("allows explicit typed production flags", () => {
    const flags = getFeatureFlags({
      NODE_ENV: "production",
      FEATURE_FOOD_RECOGNITION: "true",
      FEATURE_SOCIAL: "1",
    });
    expect(flags.foodRecognition).toBe(true);
    expect(flags.social).toBe(true);
    expect(flags.billing).toBe(false);
  });

  it("reports a clearly degraded development feature", async () => {
    const source = new MemoryEntitlementSource("PRO");
    const decision = await decideFeatureAccess(source, "user", "voiceCoach", {
      flags: getFeatureFlags({ NODE_ENV: "development" }),
    });
    expect(decision).toMatchObject({ allowed: false, reason: "flag-disabled", degraded: true });
  });

  it("enforces plan membership and explicit overrides", async () => {
    const flags = { ...getFeatureFlags({ NODE_ENV: "production" }), foodRecognition: true };
    expect((await decideFeatureAccess(new MemoryEntitlementSource("FREE"), "u", "foodRecognition", { flags })).reason)
      .toBe("not-entitled");
    expect((await decideFeatureAccess(
      new MemoryEntitlementSource("FREE", { foodRecognition: true }),
      "u",
      "foodRecognition",
      { flags },
    )).allowed).toBe(true);
  });

  it("increments usage and rejects once a monthly limit is reached", async () => {
    const source = new MemoryEntitlementSource("PLUS");
    const flags = { ...getFeatureFlags({ NODE_ENV: "production" }), foodRecognition: true };
    for (let index = 0; index < 30; index += 1) {
      await consumeFeature(source, "u", "foodRecognition", { flags, now: new Date("2026-07-17") });
    }
    const decision = await decideFeatureAccess(source, "u", "foodRecognition", {
      flags,
      now: new Date("2026-07-17"),
    });
    expect(decision).toMatchObject({ allowed: false, used: 30, limit: 30, reason: "limit-reached" });
  });

  it("uses a stable UTC monthly key", () => {
    expect(monthlyPeriodKey(new Date("2026-01-31T23:59:59Z"))).toBe("2026-01");
  });
});

describe("billing webhook projection", () => {
  const event = {
    id: "evt_1",
    type: "subscription.created" as const,
    occurredAt: "2026-07-17T10:00:00.000Z",
    customerId: "cus_1",
    subscriptionId: "sub_1",
    userId: "cm12345678901234567890123",
    plan: "PLUS" as const,
    status: "ACTIVE" as const,
    periodEndsAt: "2026-08-17T10:00:00.000Z",
  };

  it("applies a verified event once", async () => {
    const projection = new MemoryBillingProjection();
    expect(await projectBillingWebhook(projection, "test", event)).toEqual({ processed: true, duplicate: false });
    expect(await projectBillingWebhook(projection, "test", event)).toEqual({ processed: false, duplicate: true });
    expect(projection.applied).toHaveLength(1);
  });

  it("scopes idempotency to the provider", async () => {
    const projection = new MemoryBillingProjection();
    await projectBillingWebhook(projection, "provider-a", event);
    await projectBillingWebhook(projection, "provider-b", event);
    expect(projection.applied).toHaveLength(2);
  });
});
