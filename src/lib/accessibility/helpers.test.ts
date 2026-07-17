import { describe, expect, it } from "vitest";
import { chartTextAlternative, nextKeyboardIndex, rovingTabIndex } from "./helpers";

describe("accessibility helpers", () => {
  it("creates one keyboard tab stop", () => {
    expect(rovingTabIndex(1, 3)).toEqual([-1, 0, -1]);
  });

  it("supports wrapped arrow and boundary navigation", () => {
    expect(nextKeyboardIndex("ArrowLeft", 0, 3)).toBe(2);
    expect(nextKeyboardIndex("End", 0, 3)).toBe(2);
  });

  it("summarizes charts without relying on color", () => {
    expect(chartTextAlternative("Sleep", ["Mon", "Tue"], [7, 8])).toBe(
      "Sleep. 2 points. Minimum 7. Maximum 8. Latest Tue: 8.",
    );
  });
});
