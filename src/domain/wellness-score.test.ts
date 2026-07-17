import { describe, expect, it } from "vitest";
import { calculateWellnessScore } from "./wellness-score";

const source = {
  hydration: [
    {
      sourceType: "WaterLog",
      sourceId: "water-1",
      observedAt: "2026-07-17T10:00:00.000Z",
      unit: "ml",
    },
  ],
};

describe("wellness score", () => {
  it("returns no score when all data is missing", () => {
    const result = calculateWellnessScore({});
    expect(result.score).toBeNull();
    expect(result.confidence).toBe(0);
    expect(result.explanation[0]).toContain("No overall score");
  });

  it("does not turn missing partial data into zero", () => {
    const result = calculateWellnessScore({
      hydrationMl: 2500,
      hydrationTargetMl: 2500,
      sleepMinutes: 8 * 60,
    });
    expect(result.score).toBe(100);
    expect(result.dimensions.mental).toBeNull();
    expect(result.missingData.missingSignals).toContain("mental");
  });

  it("normalizes tracker units and clamps values", () => {
    const result = calculateWellnessScore({
      hydrationMl: 3000,
      hydrationTargetMl: 2500,
      sleepMinutes: 420,
      sleepQuality: 5,
      activityMinutes: 90,
      activityTargetMinutes: 30,
    });
    expect(result.dimensions.hydration).toBe(100);
    expect(result.dimensions.sleep).toBe(100);
    expect(result.dimensions.activity).toBe(100);
  });

  it("combines mood and inverted stress deterministically", () => {
    const result = calculateWellnessScore({
      mood: 5,
      stress: 1,
      hydrationMl: 1250,
      hydrationTargetMl: 2500,
    });
    expect(result.dimensions.mental).toBe(100);
    expect(result.score).toBe(78.6);
  });

  it("requires enough weight observations before using trend", () => {
    const insufficient = calculateWellnessScore({
      energy: 5,
      weightTrendKgPerWeek: -0.5,
      weightObservationCount: 2,
      weightObservationSpanDays: 10,
    });
    const sufficient = calculateWellnessScore({
      energy: 5,
      weightTrendKgPerWeek: -0.5,
      weightObservationCount: 3,
      weightObservationSpanDays: 10,
    });
    expect(insufficient.dimensions.physical).toBe(100);
    expect(insufficient.explanation.at(-1)).toContain("Weight trend excluded");
    expect(sufficient.dimensions.physical).toBe(97);
  });

  it("raises confidence with coverage and preserves provenance", () => {
    const partial = calculateWellnessScore({
      hydrationMl: 2500,
      hydrationTargetMl: 2500,
      sleepMinutes: 480,
    });
    const documented = calculateWellnessScore({
      hydrationMl: 2500,
      hydrationTargetMl: 2500,
      sleepMinutes: 480,
      mood: 4,
      stress: 2,
      provenance: source,
    });
    expect(documented.confidence).toBeGreaterThan(partial.confidence);
    expect(documented.inputProvenance).toEqual(source);
  });

  it("scores nutrition plan adherence only when a plan exists", () => {
    expect(
      calculateWellnessScore({
        nutritionPlannedMeals: 0,
        nutritionAdherentMeals: 0,
      }).dimensions.nutrition,
    ).toBeNull();
    expect(
      calculateWellnessScore({
        nutritionPlannedMeals: 3,
        nutritionAdherentMeals: 2,
      }).dimensions.nutrition,
    ).toBe(66.7);
  });
});
