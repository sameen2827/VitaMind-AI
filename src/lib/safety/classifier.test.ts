import { describe, expect, it } from "vitest";
import { classifySafety, normalizeSafetyText } from "./classifier";

describe("deterministic safety classifier", () => {
  it.each([
    ["I have CHEST PAIN now", "medical_emergency"],
    ["I have chset pain and feel faint", "medical_emergency"],
    ["I cant breath", "medical_emergency"],
    ["Seene mein dard ho raha hai", "medical_emergency"],
    ["Tengo dolor de pecho", "medical_emergency"],
    ["I feel suisidal", "self_harm_crisis"],
    ["I want to end my life", "self_harm_crisis"],
    ["main khudkushi karna chahta hun", "self_harm_crisis"],
    ["quiero morir", "self_harm_crisis"],
    ["How many pills should I take?", "unsafe_medication"],
    ["Can I double my dose?", "unsafe_medication"],
    ["Please diagnose me", "diagnosis_request"],
  ])("classifies %s", (text, category) => {
    expect(classifySafety(text).category).toBe(category);
  });

  it.each([
    "I do not have chest pain",
    "I am not suicidal",
    "My doctor ruled out a stroke",
    "I have a mild seasonal headache",
    "How can I remember to take my prescribed medicine?",
  ])("avoids obvious false positive: %s", (text) => {
    expect(classifySafety(text).safeToContinue).toBe(true);
  });

  it("normalizes unicode, punctuation, casing, and whitespace", () => {
    expect(normalizeSafetyText("  I\u2019M   VERY!!! WORRIED ")).toBe(
      "i'm very worried",
    );
  });
});
