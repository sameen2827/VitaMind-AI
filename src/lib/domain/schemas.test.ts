import { describe, expect, it } from "vitest";
import { bmiInputSchema, moodLogSchema, waterLogSchema } from "./schemas";

describe("shared domain schemas", () => {
  it("coerces valid calculator input", () => {
    expect(
      bmiInputSchema.parse({ weightKg: "72.5", heightCm: "175" }),
    ).toEqual({ weightKg: 72.5, heightCm: 175 });
  });

  it("rejects unsafe tracker ranges", () => {
    expect(waterLogSchema.safeParse({ amountMl: 49 }).success).toBe(false);
    expect(
      moodLogSchema.safeParse({
        mood: "GREAT",
        energy: 6,
        stress: 1,
      }).success,
    ).toBe(false);
  });

  it("accepts the known mood vocabulary", () => {
    expect(
      moodLogSchema.safeParse({
        mood: "VERY_LOW",
        energy: 2,
        stress: 5,
        journal: "A difficult day",
      }).success,
    ).toBe(true);
  });
});
