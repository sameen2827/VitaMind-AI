import { describe, expect, it } from "vitest";
import { bodyCompositionSchema } from "@/lib/contracts/wellness-expansion";
import { localDateAt } from "@/lib/date/user-timezone";
import {
  assertOwned,
  buildWellnessPrediction,
  challengeProgressFromSignals,
  dedupeDomainEvents,
  estimateCompletion,
  goalProgress,
  groupActivityByLocalDay,
  habitStats,
  isHabitScheduled,
  isInQuietHours,
  ledgerBalances,
  levelForXp,
  nextDeliveryAttempt,
  scheduledDates,
} from "./wellness-expansion";

describe("habit schedules and streaks", () => {
  it("evaluates daily and weekly schedules deterministically", () => {
    expect(isHabitScheduled({ frequency: "DAILY" }, "2026-07-19")).toBe(true);
    expect(isHabitScheduled({ frequency: "WEEKLY", daysOfWeek: [1, 3, 5] }, "2026-07-20")).toBe(true);
    expect(scheduledDates({ frequency: "WEEKLY", daysOfWeek: [1, 3, 5] }, "2026-07-20", "2026-07-26"))
      .toEqual(["2026-07-20", "2026-07-22", "2026-07-24"]);
  });

  it("counts only scheduled dates and aggregates completion events", () => {
    const stats = habitStats(
      { frequency: "WEEKLY", daysOfWeek: [1, 3, 5] },
      2,
      [
        { localDate: "2026-07-20", count: 1 },
        { localDate: "2026-07-20", count: 1 },
        { localDate: "2026-07-22", count: 2 },
        { localDate: "2026-07-24", count: 1 },
      ],
      "2026-07-20",
      "2026-07-24",
    );
    expect(stats).toMatchObject({ scheduled: 3, completed: 2, percentage: 67, currentStreak: 0, longestStreak: 2 });
  });

  it("groups instants by user timezone across UTC midnight and DST", () => {
    expect(localDateAt(new Date("2026-03-08T04:30:00Z"), "America/New_York")).toBe("2026-03-07");
    expect(localDateAt(new Date("2026-03-08T07:30:00Z"), "America/New_York")).toBe("2026-03-08");
    expect(localDateAt(new Date("2026-07-17T19:30:00Z"), "Asia/Karachi")).toBe("2026-07-18");
  });
});

describe("goals and body composition", () => {
  const events = [
    { value: 70, measuredAt: new Date("2026-07-01T00:00:00Z") },
    { value: 72, measuredAt: new Date("2026-07-03T00:00:00Z") },
    { value: 74, measuredAt: new Date("2026-07-05T00:00:00Z") },
  ];

  it("calculates remaining target and linear completion estimate", () => {
    const result = goalProgress({ startValue: 70, targetValue: 80, direction: "INCREASE", events });
    expect(result).toMatchObject({ current: 74, remaining: 6, percentage: 40 });
    expect(result.estimatedCompletion?.toISOString().slice(0, 10)).toBe("2026-07-11");
    expect(estimateCompletion(events, 60, "DECREASE")).toBeNull();
  });

  it("validates realistic body data and requires a measurement", () => {
    expect(bodyCompositionSchema.safeParse({ measuredAt: new Date(), weightKg: 72, waistCm: 84 }).success).toBe(true);
    expect(bodyCompositionSchema.safeParse({ measuredAt: new Date() }).success).toBe(false);
    expect(bodyCompositionSchema.safeParse({ measuredAt: new Date(), bodyFatPct: 101 }).success).toBe(false);
  });
});

describe("timeline and immutable ledger invariants", () => {
  it("deduplicates timeline domain events by id", () => {
    expect(dedupeDomainEvents([{ id: "a", value: 1 }, { id: "a", value: 2 }, { id: "b", value: 3 }]))
      .toEqual([{ id: "a", value: 2 }, { id: "b", value: 3 }]);
  });

  it("keeps balances auditable and idempotent", () => {
    const balance = ledgerBalances([
      { idempotencyKey: "award:1", transactionId: "t1", currency: "XP", amount: 120 },
      { idempotencyKey: "award:1", transactionId: "t1", currency: "XP", amount: 120 },
      { idempotencyKey: "coin:1", transactionId: "t2", currency: "COIN", amount: 50 },
      { idempotencyKey: "redeem:1", transactionId: "t3", currency: "COIN", amount: -20 },
    ]);
    expect(balance).toEqual({ XP: 120, COIN: 30 });
    expect(levelForXp(balance.XP)).toMatchObject({ level: 2, levelStart: 100, nextLevelXp: 400 });
  });
});

describe("challenge and heatmap corrections", () => {
  const signals = [
    { id: "water-1", kind: "hydration" as const, occurredAt: new Date("2026-07-17T18:30:00Z"), value: 500 },
    { id: "water-2", kind: "hydration" as const, occurredAt: new Date("2026-07-17T19:30:00Z"), value: 500 },
    { id: "water-2", kind: "hydration" as const, occurredAt: new Date("2026-07-17T19:30:00Z"), value: 500 },
    { id: "exercise-1", kind: "exercise" as const, occurredAt: new Date("2026-07-18T03:00:00Z"), value: 30 },
  ];

  it("does not overcount duplicate challenge sources and groups hydration by local day", () => {
    expect(challengeProgressFromSignals(signals, "hydration", "Asia/Karachi")).toBe(2);
    expect(challengeProgressFromSignals(signals, "exercise", "Asia/Karachi")).toBe(1);
  });

  it("aggregates hydration and exercise into daily heatmap rollups", () => {
    expect(groupActivityByLocalDay(signals, "Asia/Karachi")).toEqual([
      { localDate: "2026-07-17", activityCount: 1, hydrationMl: 500, exerciseCount: 0, breakdown: { habit: 0, hydration: 1, sleep: 0, mood: 0, exercise: 0, body: 0, goal: 0 } },
      { localDate: "2026-07-18", activityCount: 2, hydrationMl: 500, exerciseCount: 1, breakdown: { habit: 0, hydration: 1, sleep: 0, mood: 0, exercise: 1, body: 0, goal: 0 } },
    ]);
  });
});

describe("prediction safety", () => {
  const observations = Array.from({ length: 7 }, (_, index) => ({
    sourceId: `r${index}`,
    measuredAt: new Date(Date.UTC(2026, 6, index + 1)),
    value: 50 + index,
  }));

  it("requires enough unique data over enough time", () => {
    expect(buildWellnessPrediction("CONSISTENCY", observations.slice(0, 6))).toBeNull();
    expect(buildWellnessPrediction("CONSISTENCY", observations.map((item) => ({ ...item, measuredAt: observations[0].measuredAt })))).toBeNull();
  });

  it("returns evidence, confidence, version, expiry and disclaimer", () => {
    const result = buildWellnessPrediction("CONSISTENCY", observations, new Date("2026-07-08T00:00:00Z"));
    expect(result).toMatchObject({ algorithmVersion: "wellness-trend-v1", confidence: 0.66 });
    expect(result?.evidence).toHaveLength(7);
    expect(result?.expiresAt.toISOString()).toBe("2026-07-09T00:00:00.000Z");
    expect(result?.disclaimer).toContain("non-diagnostic");
  });
});

describe("notifications and ownership", () => {
  it("handles overnight quiet hours and deterministic retry cutoff", () => {
    expect(isInQuietHours("23:30", "22:00", "07:00")).toBe(true);
    expect(isInQuietHours("06:59", "22:00", "07:00")).toBe(true);
    expect(isInQuietHours("12:00", "22:00", "07:00")).toBe(false);
    expect(nextDeliveryAttempt(1, new Date("2026-07-17T00:00:00Z"))?.toISOString()).toBe("2026-07-17T00:02:00.000Z");
    expect(nextDeliveryAttempt(3, new Date(), 3)).toBeNull();
  });

  it("rejects cross-owner access without revealing existence", () => {
    expect(assertOwned({ userId: "u1", id: "r1" }, "u1").id).toBe("r1");
    expect(() => assertOwned({ userId: "u1", id: "r1" }, "u2")).toThrow("Resource not found");
    expect(() => assertOwned(null, "u1")).toThrow("Resource not found");
  });
});
