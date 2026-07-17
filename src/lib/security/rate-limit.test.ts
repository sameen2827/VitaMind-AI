import { describe, expect, it, vi } from "vitest";
import { InMemoryRateLimiter } from "./rate-limit";

describe("in-memory rate limiter", () => {
  it("allows up to the policy limit and then blocks", async () => {
    const limiter = new InMemoryRateLimiter();
    const policy = { limit: 2, windowMs: 60_000 };
    expect((await limiter.consume("key", policy)).allowed).toBe(true);
    expect((await limiter.consume("key", policy)).allowed).toBe(true);
    expect((await limiter.consume("key", policy)).allowed).toBe(false);
  });

  it("resets expired windows", async () => {
    vi.useFakeTimers();
    try {
      const limiter = new InMemoryRateLimiter();
      const policy = { limit: 1, windowMs: 1_000 };
      expect((await limiter.consume("key", policy)).allowed).toBe(true);
      expect((await limiter.consume("key", policy)).allowed).toBe(false);
      vi.advanceTimersByTime(1_001);
      expect((await limiter.consume("key", policy)).allowed).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps distinct identities isolated", async () => {
    const limiter = new InMemoryRateLimiter();
    const policy = { limit: 1, windowMs: 60_000 };
    await limiter.consume("user:a", policy);
    expect((await limiter.consume("user:b", policy)).allowed).toBe(true);
  });
});
