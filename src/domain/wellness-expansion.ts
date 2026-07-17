import { addLocalDays, localDateAt, type LocalDate } from "@/lib/date/user-timezone";
import type { HabitSchedule } from "@/lib/contracts/wellness-expansion";
import { WELLNESS_PREDICTION_DISCLAIMER } from "@/lib/contracts/wellness-expansion";

const DAY_MS = 86_400_000;

export function weekdayOf(localDate: string) {
  return new Date(`${localDate}T12:00:00Z`).getUTCDay();
}

export function isHabitScheduled(schedule: HabitSchedule, localDate: string) {
  return schedule.frequency === "DAILY" || schedule.daysOfWeek.includes(weekdayOf(localDate));
}

export function scheduledDates(schedule: HabitSchedule, from: LocalDate, through: LocalDate) {
  const dates: LocalDate[] = [];
  for (let date = from; date <= through; date = addLocalDays(date, 1)) {
    if (isHabitScheduled(schedule, date)) dates.push(date);
  }
  return dates;
}

export type Completion = { localDate: string; count: number };

export function habitStats(
  schedule: HabitSchedule,
  targetCount: number,
  completions: Completion[],
  from: LocalDate,
  through: LocalDate,
) {
  const counts = completions.reduce<Record<string, number>>((result, item) => {
    result[item.localDate] = (result[item.localDate] ?? 0) + item.count;
    return result;
  }, {});
  const expected = scheduledDates(schedule, from, through);
  const completed = expected.filter((date) => (counts[date] ?? 0) >= targetCount);
  let currentStreak = 0;
  for (let index = expected.length - 1; index >= 0; index -= 1) {
    if ((counts[expected[index]] ?? 0) < targetCount) break;
    currentStreak += 1;
  }
  let longestStreak = 0;
  let run = 0;
  for (const date of expected) {
    run = (counts[date] ?? 0) >= targetCount ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }
  return {
    scheduled: expected.length,
    completed: completed.length,
    percentage: expected.length ? Math.round((completed.length / expected.length) * 100) : 0,
    currentStreak,
    longestStreak,
    calendar: expected.map((date) => ({
      date,
      scheduled: true,
      count: counts[date] ?? 0,
      complete: (counts[date] ?? 0) >= targetCount,
    })),
  };
}

export function goalProgress(input: {
  startValue: number;
  targetValue: number;
  direction: "INCREASE" | "DECREASE";
  events: Array<{ value: number; measuredAt: Date }>;
}) {
  const latest = [...input.events].sort((a, b) => b.measuredAt.getTime() - a.measuredAt.getTime())[0];
  const current = latest?.value ?? input.startValue;
  const total = Math.abs(input.targetValue - input.startValue);
  const moved = input.direction === "INCREASE"
    ? current - input.startValue
    : input.startValue - current;
  const remaining = input.direction === "INCREASE"
    ? Math.max(0, input.targetValue - current)
    : Math.max(0, current - input.targetValue);
  return {
    current,
    remaining,
    percentage: total ? Math.round(Math.min(1, Math.max(0, moved / total)) * 100) : 100,
    estimatedCompletion: estimateCompletion(input.events, input.targetValue, input.direction),
  };
}

export function estimateCompletion(
  events: Array<{ value: number; measuredAt: Date }>,
  targetValue: number,
  direction: "INCREASE" | "DECREASE",
) {
  const ordered = [...events].sort((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime());
  if (ordered.length < 2) return null;
  const origin = ordered[0].measuredAt.getTime();
  const points = ordered.map((event) => ({
    x: (event.measuredAt.getTime() - origin) / DAY_MS,
    y: event.value,
  }));
  const xMean = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const yMean = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  const denominator = points.reduce((sum, point) => sum + (point.x - xMean) ** 2, 0);
  if (!denominator) return null;
  const slope = points.reduce((sum, point) => sum + (point.x - xMean) * (point.y - yMean), 0) / denominator;
  if ((direction === "INCREASE" && slope <= 0) || (direction === "DECREASE" && slope >= 0)) return null;
  const day = (targetValue - (yMean - slope * xMean)) / slope;
  const latestDay = points.at(-1)!.x;
  if (!Number.isFinite(day) || day < latestDay || day - latestDay > 3650) return null;
  return new Date(origin + day * DAY_MS);
}

export function calculateBmi(weightKg?: number, heightCm?: number) {
  if (!weightKg || !heightCm) return undefined;
  return Math.round((weightKg / (heightCm / 100) ** 2) * 10) / 10;
}

export type PredictionObservation = { value: number; measuredAt: Date; sourceId: string };

export function buildWellnessPrediction(
  kind: string,
  observations: PredictionObservation[],
  now = new Date(),
) {
  const unique = [...new Map(observations.map((item) => [item.sourceId, item])).values()]
    .sort((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime());
  const spanDays = unique.length < 2
    ? 0
    : (unique.at(-1)!.measuredAt.getTime() - unique[0].measuredAt.getTime()) / DAY_MS;
  if (unique.length < 7 || spanDays < 6) return null;
  const estimate = estimateCompletion(unique, unique.at(-1)!.value, "INCREASE");
  const recent = unique.slice(-7);
  const average = recent.reduce((sum, item) => sum + item.value, 0) / recent.length;
  const confidence = Math.min(0.9, 0.45 + unique.length * 0.025 + Math.min(spanDays, 30) * 0.005);
  return {
    kind,
    algorithmVersion: "wellness-trend-v1",
    prediction: { sevenDayAverage: Math.round(average * 100) / 100, trendAnchor: estimate?.toISOString() ?? null },
    evidence: unique.map((item) => ({ sourceId: item.sourceId, measuredAt: item.measuredAt.toISOString(), value: item.value })),
    confidence: Math.round(confidence * 100) / 100,
    generatedAt: now,
    expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    disclaimer: WELLNESS_PREDICTION_DISCLAIMER,
  };
}

export type ActivitySignal = {
  id: string;
  kind: "habit" | "hydration" | "sleep" | "mood" | "exercise" | "body" | "goal";
  occurredAt: Date;
  value?: number;
};

export function groupActivityByLocalDay(signals: ActivitySignal[], timezone: string) {
  const byDay = new Map<string, ActivitySignal[]>();
  for (const signal of new Map(signals.map((item) => [item.id, item])).values()) {
    const date = localDateAt(signal.occurredAt, timezone);
    byDay.set(date, [...(byDay.get(date) ?? []), signal]);
  }
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([localDate, items]) => ({
    localDate,
    activityCount: items.length,
    hydrationMl: items.filter((item) => item.kind === "hydration").reduce((sum, item) => sum + (item.value ?? 0), 0),
    exerciseCount: items.filter((item) => item.kind === "exercise").length,
    breakdown: Object.fromEntries(
      ["habit", "hydration", "sleep", "mood", "exercise", "body", "goal"].map((kind) => [
        kind,
        items.filter((item) => item.kind === kind).length,
      ]),
    ),
  }));
}

export function challengeProgressFromSignals(signals: ActivitySignal[], kind: ActivitySignal["kind"], timezone: string) {
  const unique = [...new Map(signals.filter((item) => item.kind === kind).map((item) => [item.id, item])).values()];
  if (kind === "hydration") {
    return new Set(unique.map((item) => localDateAt(item.occurredAt, timezone))).size;
  }
  return unique.length;
}

export type LedgerEntry = { idempotencyKey: string; transactionId: string; currency: "XP" | "COIN"; amount: number };

export function ledgerBalances(entries: LedgerEntry[]) {
  const unique = [...new Map(entries.map((entry) => [entry.idempotencyKey, entry])).values()];
  return unique.reduce((result, entry) => {
    result[entry.currency] += entry.amount;
    return result;
  }, { XP: 0, COIN: 0 });
}

export function levelForXp(xp: number) {
  const safeXp = Math.max(0, xp);
  const level = Math.floor(Math.sqrt(safeXp / 100)) + 1;
  const levelStart = (level - 1) ** 2 * 100;
  const nextLevelXp = level ** 2 * 100;
  return { level, levelStart, nextLevelXp, progress: Math.round(((safeXp - levelStart) / (nextLevelXp - levelStart)) * 100) };
}

function minutes(value: string) {
  const [hours, mins] = value.split(":").map(Number);
  return hours * 60 + mins;
}

export function isInQuietHours(localTime: string, start: string, end: string) {
  const current = minutes(localTime);
  const from = minutes(start);
  const until = minutes(end);
  if (from === until) return true;
  return from < until ? current >= from && current < until : current >= from || current < until;
}

export function nextDeliveryAttempt(attempt: number, now: Date, maxAttempts = 3) {
  if (attempt >= maxAttempts) return null;
  return new Date(now.getTime() + Math.min(60, 2 ** Math.max(0, attempt)) * 60_000);
}

export function dedupeDomainEvents<T extends { id: string }>(events: T[]) {
  return [...new Map(events.map((event) => [event.id, event])).values()];
}

export function assertOwned<T extends { userId: string }>(entity: T | null, userId: string): T {
  if (!entity || entity.userId !== userId) throw new Error("Resource not found");
  return entity;
}
