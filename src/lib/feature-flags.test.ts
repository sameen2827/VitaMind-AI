import { describe, expect, it } from "vitest";
import { wellnessFeatureFlags } from "./feature-flags";

describe("enterprise feature gating", () => {
  it("keeps connectors, privacy center, and push disabled by default", () => {
    const flags = wellnessFeatureFlags({ NODE_ENV: "test" });
    expect(flags.healthConnectors).toBe(false);
    expect(flags.privacyCenter).toBe(false);
    expect(flags.pushNotifications).toBe(false);
  });

  it("allows explicit opt-in without changing legacy URLs", () => {
    const flags = wellnessFeatureFlags({ NODE_ENV: "test", WELLNESS_FEATURE_FLAGS: "healthConnectors,privacyCenter" });
    expect(flags.healthConnectors).toBe(true);
    expect(flags.privacyCenter).toBe(true);
    expect(flags.advancedDashboard).toBe(false);
  });
});
