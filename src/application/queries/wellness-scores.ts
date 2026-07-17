import { prisma } from "@/lib/db/prisma";
import {
  addLocalDays,
  localDateAt,
  localDateDatabaseValue,
  localWeekWindow,
} from "@/lib/date/user-timezone";
import { WELLNESS_ALGORITHM_VERSION } from "@/domain/wellness-score";

export type ScoreSnapshotValue = {
  localDate: Date;
  score: number | null;
  physical: number | null;
  mental: number | null;
  nutrition: number | null;
  hydration: number | null;
  sleep: number | null;
  activity: number | null;
  consistency: number | null;
  confidence: number;
};

const DIMENSIONS = [
  "physical",
  "mental",
  "nutrition",
  "hydration",
  "sleep",
  "activity",
  "consistency",
] as const;

const average = (values: number[]) =>
  values.length
    ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) /
      10
    : null;

/** Pure aggregate: null scores/dimensions are excluded rather than converted to zero. */
export function aggregateScoreSnapshots(snapshots: ScoreSnapshotValue[]) {
  const scores = snapshots.flatMap((snapshot) =>
    snapshot.score === null ? [] : [snapshot.score],
  );
  return {
    averageScore: average(scores),
    scoredDays: scores.length,
    totalDays: snapshots.length,
    confidence: average(snapshots.map((snapshot) => snapshot.confidence)) ?? 0,
    dimensions: Object.fromEntries(
      DIMENSIONS.map((dimension) => [
        dimension,
        average(
          snapshots.flatMap((snapshot) =>
            snapshot[dimension] === null ? [] : [snapshot[dimension]],
          ),
        ),
      ]),
    ) as Record<(typeof DIMENSIONS)[number], number | null>,
  };
}

function monthRange(instant: Date, timezone: string) {
  const current = localDateAt(instant, timezone);
  const startDate = `${current.slice(0, 7)}-01`;
  const [year, month] = startDate.split("-").map(Number);
  const endDate = `${month === 12 ? year + 1 : year}-${String((month % 12) + 1).padStart(2, "0")}-01`;
  const previousStartDate = `${month === 1 ? year - 1 : year}-${String(
    month === 1 ? 12 : month - 1,
  ).padStart(2, "0")}-01`;
  return { startDate, endDate, previousStartDate };
}

export async function getScorePeriodAggregate(
  userId: string,
  period: "week" | "month",
  now = new Date(),
) {
  const preference = await prisma.userPreferences.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  const timezone = preference?.timezone ?? "UTC";
  const range =
    period === "week"
      ? (() => {
          const week = localWeekWindow(now, timezone);
          return {
            startDate: week.startDate,
            endDate: week.endDate,
            previousStartDate: addLocalDays(week.startDate, -7),
          };
        })()
      : monthRange(now, timezone);
  const snapshots = await prisma.wellnessScoreSnapshot.findMany({
    where: {
      userId,
      algorithmVersion: WELLNESS_ALGORITHM_VERSION,
      localDate: {
        gte: localDateDatabaseValue(range.previousStartDate),
        lt: localDateDatabaseValue(range.endDate),
      },
    },
    orderBy: { localDate: "asc" },
    select: {
      localDate: true,
      score: true,
      physical: true,
      mental: true,
      nutrition: true,
      hydration: true,
      sleep: true,
      activity: true,
      consistency: true,
      confidence: true,
    },
  });
  const currentStart = localDateDatabaseValue(range.startDate);
  const current = aggregateScoreSnapshots(
    snapshots.filter((snapshot) => snapshot.localDate >= currentStart),
  );
  const previous = aggregateScoreSnapshots(
    snapshots.filter((snapshot) => snapshot.localDate < currentStart),
  );
  return {
    period,
    timezone,
    startDate: range.startDate,
    endDate: range.endDate,
    current,
    previous,
    delta:
      current.averageScore === null || previous.averageScore === null
        ? null
        : Math.round((current.averageScore - previous.averageScore) * 10) / 10,
  };
}
