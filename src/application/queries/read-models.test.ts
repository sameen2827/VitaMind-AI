import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDashboardInputs } = vi.hoisted(() => ({
  getDashboardInputs: vi.fn(),
}));

vi.mock("@/infrastructure/prisma/repositories", () => ({
  analyticsReadRepository: {
    getDashboardInputs,
    getAnalyticsInputs: vi.fn(),
  },
  goalsGamificationRepository: {},
  reportsRepository: {},
  trackerRepository: {},
  userProfileRepository: {},
}));

import { getDashboardStats } from "./read-models";

describe("dashboard read model", () => {
  beforeEach(() => {
    getDashboardInputs.mockReset();
  });

  it("derives dashboard values without invoking a command or write port", async () => {
    getDashboardInputs.mockResolvedValue({
      profile: null,
      sleepLogs: [],
      weightLogs: [],
      moodLogs: [],
      waterLogs: [],
      bmiRecord: null,
      dailyTip: null,
      activeDietPlan: null,
      preferences: { timezone: "UTC" },
      scoreSnapshot: null,
    });

    const result = await getDashboardStats("user-1", new Date("2026-07-17T12:00:00Z"));

    expect(result.wellnessScore).toBeNull();
    expect(result.scoreDetails.explanation[0]).toContain("Compatibility estimate");
    expect(result.waterToday).toBe(0);
    expect(getDashboardInputs).toHaveBeenCalledTimes(1);
  });
});
