import { describe, expect, it } from "vitest";
import { detectEmotionFallback } from "./stress-guidelines";

describe("detectEmotionFallback", () => {
  it("identifies primary and secondary emotions in input order", () => {
    const result = detectEmotionFallback(
      "I feel anxious, overwhelmed, and exhausted today.",
    );

    expect(result.primaryEmotion).toBe("anxious");
    expect(result.secondaryEmotions).toEqual(["overwhelmed", "tired"]);
    expect(result.stressLevel).toBe(7);
    expect(result.energyLevel).toBe(3);
  });

  it("returns conservative defaults for unmatched input", () => {
    const result = detectEmotionFallback("Today has been ordinary.");

    expect(result.primaryEmotion).toBe("mixed");
    expect(result.secondaryEmotions).toEqual([]);
    expect(result.stressLevel).toBe(4);
    expect(result.energyLevel).toBe(5);
  });
});
