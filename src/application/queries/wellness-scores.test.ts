import { describe, expect, it } from "vitest";
import { aggregateScoreSnapshots, type ScoreSnapshotValue } from "./wellness-scores";

const snapshot = (
  score: number | null,
  confidence: number,
  hydration: number | null,
): ScoreSnapshotValue => ({
  localDate: new Date("2026-07-17T00:00:00Z"),
  score,
  confidence,
  hydration,
  physical: null,
  mental: null,
  nutrition: null,
  sleep: null,
  activity: null,
  consistency: null,
});

describe("score period aggregates", () => {
  it("excludes missing values and reports coverage", () => {
    const result = aggregateScoreSnapshots([
      snapshot(80, 0.8, 100),
      snapshot(null, 0.2, null),
      snapshot(60, 0.6, 50),
    ]);
    expect(result.averageScore).toBe(70);
    expect(result.scoredDays).toBe(2);
    expect(result.totalDays).toBe(3);
    expect(result.dimensions.hydration).toBe(75);
    expect(result.dimensions.sleep).toBeNull();
    expect(result.confidence).toBe(0.5);
  });
});
