import { describe, expect, it } from "vitest";
import {
  appendCurrentMessageOnce,
  latestMessagesChronologically,
} from "./conversation-history";

describe("coach conversation history", () => {
  it("selects the latest N messages and returns them chronologically", () => {
    const newestFirst = [5, 4, 3, 2, 1].map((value) => ({
      id: String(value),
      role: "user",
      content: String(value),
      createdAt: new Date(`2026-01-0${value}T00:00:00Z`),
    }));
    expect(latestMessagesChronologically(newestFirst, 3).map((item) => item.id)).toEqual([
      "3",
      "4",
      "5",
    ]);
  });

  it("does not inject a newly persisted first message twice", () => {
    const first = { role: "user", content: "Improve my sleep" };
    expect(appendCurrentMessageOnce([first], first, true)).toEqual([first]);
    expect(appendCurrentMessageOnce([], first, false)).toEqual([first]);
  });
});
