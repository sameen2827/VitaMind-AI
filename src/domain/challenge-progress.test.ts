import { describe, expect, it } from "vitest";
import { projectChallengeProgressValue } from "./challenge-progress";

describe("challenge progress projection", () => {
  it("does not inflate or regress when the same observation is replayed", () => {
    const first = projectChallengeProgressValue(null, 3, 5);
    const replay = projectChallengeProgressValue(
      { progress: first.progress, completed: first.completed },
      3,
      5,
    );
    const stale = projectChallengeProgressValue(
      { progress: replay.progress, completed: replay.completed },
      2,
      5,
    );

    expect(first.progress).toBe(3);
    expect(replay.progress).toBe(3);
    expect(stale.progress).toBe(3);
  });

  it("announces completion only on the transition", () => {
    const completed = projectChallengeProgressValue(
      { progress: 4, completed: false },
      5,
      5,
    );
    const replay = projectChallengeProgressValue(
      { progress: completed.progress, completed: completed.completed },
      5,
      5,
    );

    expect(completed.newlyCompleted).toBe(true);
    expect(replay.newlyCompleted).toBe(false);
  });
});
