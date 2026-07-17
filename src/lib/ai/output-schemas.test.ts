import { describe, expect, it } from "vitest";
import {
  dietPlanOutputSchema,
  emotionAnalysisSchema,
  exercisePlanOutputSchema,
  symptomAnalysisSchema,
} from "./output-schemas";
import {
  FALLBACK_DIET_PLAN,
  FALLBACK_EXERCISE_PLAN,
} from "./fallback-plans";
import { detectEmotionFallback } from "@/lib/wellness/stress-guidelines";

describe("structured AI output schemas", () => {
  it("accepts application fallbacks", () => {
    expect(dietPlanOutputSchema.safeParse(FALLBACK_DIET_PLAN).success).toBe(true);
    expect(exercisePlanOutputSchema.safeParse(FALLBACK_EXERCISE_PLAN).success).toBe(true);
    expect(emotionAnalysisSchema.safeParse(detectEmotionFallback("stressed")).success).toBe(true);
  });

  it("rejects malformed and unsafe plan ranges", () => {
    expect(dietPlanOutputSchema.safeParse({ meals: [] }).success).toBe(false);
    expect(
      exercisePlanOutputSchema.safeParse({
        name: "Plan",
        goal: "Move",
        difficulty: "easy",
        workouts: [{ dayOfWeek: 9, exercise: "Walk" }],
      }).success,
    ).toBe(false);
  });

  it("requires complete bounded symptom and emotion output", () => {
    expect(symptomAnalysisSchema.safeParse({ overview: "Maybe" }).success).toBe(false);
    expect(
      emotionAnalysisSchema.safeParse({
        ...detectEmotionFallback("calm"),
        stressLevel: 99,
      }).success,
    ).toBe(false);
  });
});
