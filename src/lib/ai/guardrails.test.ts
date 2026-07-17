import { describe, expect, it } from "vitest";
import {
  appendMedicalReminder,
  containsRedFlag,
  sanitizeAiOutput,
} from "./guardrails";

describe("AI guardrails", () => {
  it("detects emergency language without case sensitivity", () => {
    expect(containsRedFlag("I have CHEST PAIN right now")).toBe(true);
    expect(containsRedFlag("I have a mild seasonal headache")).toBe(false);
  });

  it("replaces diagnosis, dosage, and certainty claims", () => {
    const result = sanitizeAiOutput(
      "You definitely have flu. Take 50mg now. I am sure you will recover.",
    );

    expect(result).not.toMatch(/definitely have|take 50mg|i am sure you/i);
    expect(result).toContain("educational guidance only");
  });

  it("adds a reminder exactly once", () => {
    const first = appendMedicalReminder("Stay hydrated.");
    const second = appendMedicalReminder(first);

    expect(first).toContain("not medical advice");
    expect(second).toBe(first);
  });
});
