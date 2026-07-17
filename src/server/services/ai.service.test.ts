import { describe, expect, it } from "vitest";
import * as aiService from "./ai.service";

describe("AI service compatibility facade", () => {
  it("retains the established public exports", () => {
    expect(aiService.generateCoachResponse).toBeTypeOf("function");
    expect(aiService.generateSymptomResponse).toBeTypeOf("function");
    expect(aiService.generateDietPlan).toBeTypeOf("function");
    expect(aiService.generateExercisePlan).toBeTypeOf("function");
    expect(aiService.analyzeEmotion).toBeTypeOf("function");
    expect(aiService.generateDailyTip).toBeTypeOf("function");
  });
});
