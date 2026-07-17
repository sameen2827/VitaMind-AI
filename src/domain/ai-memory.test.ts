import { describe, expect, it } from "vitest";
import {
  chooseConflictWinner,
  paginateMemories,
  rankMemories,
  selectPrunableMemoryIds,
  type MemoryRecord,
} from "./ai-memory";

const now = new Date("2026-07-17T12:00:00Z");

function memory(
  id: string,
  overrides: Partial<MemoryRecord> = {},
): MemoryRecord {
  return {
    id,
    userId: "user-1",
    category: "PREFERENCE",
    key: "routine",
    content: `memory ${id}`,
    normalizedContent: `memory ${id}`,
    confidence: 0.7,
    pinned: false,
    expiresAt: null,
    deletedAt: null,
    updatedAt: now,
    ...overrides,
  };
}

describe("AI memory policies", () => {
  it("paginates pinned-first with stable ordering", () => {
    const records = [
      memory("b"),
      memory("c", { pinned: true }),
      memory("a"),
    ];
    const first = paginateMemories(records, { limit: 2 });
    expect(first.items.map((item) => item.id)).toEqual(["c", "a"]);
    expect(
      paginateMemories(records, { limit: 2, afterId: first.nextCursor ?? undefined }).items.map(
        (item) => item.id,
      ),
    ).toEqual(["b"]);
  });

  it("lets explicit corrections resolve conflicts unless an item is pinned", () => {
    const inferred = memory("inferred", { confidence: 0.99, sourceType: "TRACKER" });
    const corrected = memory("corrected", {
      confidence: 0.8,
      sourceType: "USER_CORRECTION",
    });
    expect(chooseConflictWinner([inferred, corrected])?.id).toBe("corrected");
    expect(chooseConflictWinner([inferred, { ...corrected, pinned: true }])?.id).toBe(
      "corrected",
    );
  });

  it("prunes expired and excess unpinned memories but preserves pinned items", () => {
    const expired = memory("expired", { expiresAt: new Date("2026-07-16T00:00:00Z") });
    const pinnedExpired = memory("pinned", {
      pinned: true,
      expiresAt: new Date("2026-07-16T00:00:00Z"),
    });
    const recent = memory("recent");
    const old = memory("old", { updatedAt: new Date("2025-01-01T00:00:00Z") });
    expect(selectPrunableMemoryIds([expired, pinnedExpired, recent, old], now, 1)).toEqual([
      "expired",
      "old",
    ]);
  });

  it("ranks relevant and pinned memories deterministically", () => {
    const sleep = memory("sleep", { content: "Prefer a short sleep routine" });
    const food = memory("food", { key: "nutrition", content: "Prefer vegetarian meals" });
    const pinned = memory("pinned", { content: "Keep advice concise", pinned: true });
    expect(rankMemories([food, sleep, pinned], "sleep routine", now).map((item) => item.id)).toEqual([
      "sleep",
      "pinned",
    ]);
  });
});
