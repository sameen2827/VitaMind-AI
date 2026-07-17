import { describe, expect, it, vi } from "vitest";
import {
  ComputeDailyWellnessScore,
  type WellnessScoreProjectionRepository,
} from "./compute-daily-wellness-score";

describe("daily wellness score projection", () => {
  it("upserts the same local day and version idempotently", async () => {
    const stored = new Map<string, unknown>();
    const repository: WellnessScoreProjectionRepository = {
      loadDailyInputs: vi.fn().mockResolvedValue({
        timezone: "Asia/Karachi",
        localDate: "2026-07-17",
        windowStart: new Date("2026-07-16T19:00:00Z"),
        windowEnd: new Date("2026-07-17T19:00:00Z"),
        hydrationMl: 2500,
        hydrationTargetMl: 2500,
        sleepMinutes: 480,
        provenance: {},
      }),
      upsertDailyProjection: vi.fn(async (userId, inputs, result) => {
        stored.set(`${userId}:${inputs.localDate}:${result.algorithmVersion}`, result);
      }),
    };
    const command = new ComputeDailyWellnessScore(repository);

    const first = await command.execute("user-1");
    const second = await command.execute("user-1");

    expect(second).toEqual(first);
    expect(stored.size).toBe(1);
    expect(repository.upsertDailyProjection).toHaveBeenCalledTimes(2);
  });
});
