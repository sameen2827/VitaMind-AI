import { describe, expect, it, vi } from "vitest";
import { createWellnessScoreProjectionHandlers } from "./wellness-score-projection";

describe("wellness score outbox projection", () => {
  it("projects sleep onto its effective local day", async () => {
    const execute = vi.fn().mockResolvedValue(undefined);
    const handlers = createWellnessScoreProjectionHandlers({ execute });

    await handlers["tracker.sleep.logged"]({
      id: "event-1",
      type: "tracker.sleep.logged",
      aggregateType: "User",
      aggregateId: "user-1",
      payload: {
        loggedAt: "2026-07-17T20:00:00.000Z",
        effectiveAt: "2026-07-17T11:00:00.000Z",
      },
      attempts: 1,
      occurredAt: new Date("2026-07-17T20:00:00.000Z"),
    });

    expect(execute).toHaveBeenCalledWith(
      "user-1",
      new Date("2026-07-17T11:00:00.000Z"),
    );
  });
});
