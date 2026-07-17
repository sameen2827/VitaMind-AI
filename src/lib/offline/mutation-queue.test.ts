import { describe, expect, it } from "vitest";
import { applyFlushResult, enqueueMutation, OFFLINE_MAX_ATTEMPTS } from "./mutation-queue";

const mutation = (key: string) => ({
  idempotencyKey: key,
  endpoint: "/api/v1/trackers/offline" as const,
  method: "POST" as const,
  body: { kind: "water", amountMl: 250 },
  createdAt: "2026-07-17T00:00:00.000Z",
});

describe("offline tracker queue", () => {
  it("is bounded and ignores duplicate idempotency keys", () => {
    const one = enqueueMutation([], mutation("one"), 1);
    expect(enqueueMutation(one, mutation("one"), 1)).toHaveLength(1);
    expect(() => enqueueMutation(one, mutation("two"), 1)).toThrow(/full/i);
  });

  it("uses server-wins conflict resolution", () => {
    const queue = enqueueMutation([], mutation("one"));
    expect(applyFlushResult(queue, "one", "conflict")).toEqual([]);
  });

  it("backs off and eventually drops exhausted retries", () => {
    let queue = enqueueMutation([], mutation("one"));
    for (let attempt = 0; attempt < OFFLINE_MAX_ATTEMPTS; attempt += 1) {
      queue = applyFlushResult(queue, "one", "retry", new Date("2026-07-17T00:00:00Z"));
    }
    expect(queue).toEqual([]);
  });
});
