import type { Prisma } from "@prisma/client";
import { calculateWaterGoal } from "@/application/use-cases/tracker-commands";
import {
  calculateWellnessScore,
  type ScoreProvenance,
  type WellnessScoreInput,
  WELLNESS_ALGORITHM_VERSION,
} from "@/domain/wellness-score";
import {
  localDateDatabaseValue,
  localDayWindow,
} from "@/lib/date/user-timezone";
import { prisma } from "@/lib/db/prisma";

type DailyInputs = WellnessScoreInput & {
  timezone: string;
  localDate: string;
  windowStart: Date;
  windowEnd: Date;
  weightKg?: number | null;
};

export type DailyScoreProjection = ReturnType<typeof calculateWellnessScore> & {
  timezone: string;
  localDate: string;
};

export interface WellnessScoreProjectionRepository {
  loadDailyInputs(userId: string, instant: Date): Promise<DailyInputs>;
  upsertDailyProjection(
    userId: string,
    inputs: DailyInputs,
    result: ReturnType<typeof calculateWellnessScore>,
  ): Promise<void>;
}

const average = (values: number[]) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

function source(
  sourceType: string,
  records: Array<{ id: string; observedAt: Date }>,
  unit?: string,
) {
  return records.map((record) => ({
    sourceType,
    sourceId: record.id,
    observedAt: record.observedAt.toISOString(),
    ...(unit ? { unit } : {}),
  }));
}

export class PrismaWellnessScoreProjectionRepository
  implements WellnessScoreProjectionRepository
{
  async loadDailyInputs(userId: string, instant: Date): Promise<DailyInputs> {
    const [preferences, profile] = await Promise.all([
      prisma.userPreferences.findUnique({
        where: { userId },
        select: { timezone: true },
      }),
      prisma.profile.findUnique({
        where: { userId },
        select: { weightKg: true, activityLevel: true },
      }),
    ]);
    const timezone = preferences?.timezone ?? "UTC";
    const day = localDayWindow(instant, timezone);
    const dateValue = localDateDatabaseValue(day.localDate);
    const weightSince = new Date(day.end.getTime() - 30 * 86_400_000);

    const [waterLogs, sleepLogs, moodLogs, weightLogs, activityGoal, dietPlan, dailyGoals] =
      await Promise.all([
        prisma.waterLog.findMany({
          where: { userId, loggedAt: { gte: day.start, lt: day.end } },
          orderBy: { loggedAt: "asc" },
        }),
        prisma.sleepLog.findMany({
          where: { userId, wakeTime: { gte: day.start, lt: day.end } },
          orderBy: { wakeTime: "asc" },
        }),
        prisma.moodLog.findMany({
          where: { userId, loggedAt: { gte: day.start, lt: day.end } },
          orderBy: { loggedAt: "asc" },
        }),
        prisma.weightLog.findMany({
          where: { userId, loggedAt: { gte: weightSince, lt: day.end } },
          orderBy: { loggedAt: "asc" },
        }),
        prisma.dailyGoal.findUnique({
          where: { userId_type_date: { userId, type: "EXERCISE", date: dateValue } },
        }),
        prisma.dietPlan.findFirst({
          where: {
            userId,
            active: true,
            startDate: { lt: day.end },
            OR: [{ endDate: null }, { endDate: { gte: day.start } }],
          },
          include: { meals: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.dailyGoal.findMany({ where: { userId, date: dateValue } }),
      ]);

    const hydrationMl = waterLogs.length
      ? waterLogs.reduce((sum, log) => sum + log.amountMl, 0)
      : null;
    const hydrationTargetMl = profile?.weightKg
      ? calculateWaterGoal(profile.weightKg, profile.activityLevel ?? "light")
      : 2500;
    const sleepMinutes = average(
      sleepLogs.map((log) => (log.wakeTime.getTime() - log.bedTime.getTime()) / 60_000),
    );
    const moodValues: Record<string, number> = {
      GREAT: 5,
      GOOD: 4,
      NEUTRAL: 3,
      LOW: 2,
      VERY_LOW: 1,
    };
    const firstWeight = weightLogs[0];
    const lastWeight = weightLogs.at(-1);
    const weightSpanDays =
      firstWeight && lastWeight
        ? (lastWeight.loggedAt.getTime() - firstWeight.loggedAt.getTime()) / 86_400_000
        : 0;
    const weightTrendKgPerWeek =
      firstWeight && lastWeight && weightLogs.length >= 3 && weightSpanDays >= 7
        ? ((lastWeight.weightKg - firstWeight.weightKg) / weightSpanDays) * 7
        : null;
    const weekday = new Date(`${day.localDate}T12:00:00Z`).getUTCDay();
    const plannedMeals = dietPlan?.meals.filter((meal) => meal.dayOfWeek === weekday).length ?? 0;
    const provenance: ScoreProvenance = {
      ...(waterLogs.length
        ? { hydration: source("WaterLog", waterLogs.map((log) => ({ id: log.id, observedAt: log.loggedAt })), "ml") }
        : {}),
      ...(sleepLogs.length
        ? { sleep: source("SleepLog", sleepLogs.map((log) => ({ id: log.id, observedAt: log.wakeTime })), "minutes") }
        : {}),
      ...(moodLogs.length
        ? { mental: source("MoodLog", moodLogs.map((log) => ({ id: log.id, observedAt: log.loggedAt })), "1-5") }
        : {}),
      ...(activityGoal
        ? { activity: source("DailyGoal", [{ id: activityGoal.id, observedAt: activityGoal.createdAt }], "minutes") }
        : {}),
      ...(weightLogs.length
        ? { weight: source("WeightLog", weightLogs.map((log) => ({ id: log.id, observedAt: log.loggedAt })), "kg") }
        : {}),
      ...(dietPlan && plannedMeals
        ? { nutritionPlan: source("DietPlan", [{ id: dietPlan.id, observedAt: dietPlan.createdAt }], "meals") }
        : {}),
    };

    return {
      timezone,
      localDate: day.localDate,
      windowStart: day.start,
      windowEnd: day.end,
      hydrationMl,
      hydrationTargetMl,
      sleepMinutes: sleepMinutes === null ? null : Math.round(sleepMinutes),
      sleepQuality: average(sleepLogs.map((log) => log.quality)),
      mood: average(moodLogs.map((log) => moodValues[log.mood])),
      stress: average(moodLogs.map((log) => log.stress)),
      energy: average(moodLogs.map((log) => log.energy)),
      activityMinutes: activityGoal ? activityGoal.current : null,
      activityTargetMinutes: activityGoal ? activityGoal.target : null,
      nutritionPlannedMeals: plannedMeals || null,
      // There is no meal-completion source in the current schema, so plan presence is not adherence.
      nutritionAdherentMeals: null,
      weightKg: lastWeight?.weightKg ?? null,
      weightTrendKgPerWeek,
      weightObservationCount: weightLogs.length,
      weightObservationSpanDays: weightSpanDays,
      consistencyRatio: dailyGoals.length
        ? dailyGoals.filter((goal) => goal.completed).length / dailyGoals.length
        : null,
      provenance,
    };
  }

  async upsertDailyProjection(
    userId: string,
    inputs: DailyInputs,
    result: ReturnType<typeof calculateWellnessScore>,
  ) {
    const localDate = localDateDatabaseValue(inputs.localDate);
    const missingData = result.missingData as unknown as Prisma.InputJsonValue;
    const inputProvenance = result.inputProvenance as unknown as Prisma.InputJsonValue;
    const explanation = result.explanation as unknown as Prisma.InputJsonValue;
    await prisma.$transaction(async (tx) => {
      const rollup = await tx.dailyMetricRollup.upsert({
        where: { userId_localDate: { userId, localDate } },
        create: {
          userId,
          localDate,
          timezone: inputs.timezone,
          windowStart: inputs.windowStart,
          windowEnd: inputs.windowEnd,
          hydrationMl: inputs.hydrationMl,
          hydrationTargetMl: inputs.hydrationTargetMl,
          sleepMinutes: inputs.sleepMinutes,
          sleepQuality: inputs.sleepQuality,
          mood: inputs.mood,
          stress: inputs.stress,
          energy: inputs.energy,
          activityMinutes: inputs.activityMinutes,
          activityTargetMinutes: inputs.activityTargetMinutes,
          nutritionPlannedMeals: inputs.nutritionPlannedMeals,
          nutritionAdherentMeals: inputs.nutritionAdherentMeals,
          weightKg: inputs.weightKg,
          weightTrendKgPerWeek: inputs.weightTrendKgPerWeek,
          consistencyRatio: inputs.consistencyRatio,
          inputProvenance,
          missingData,
        },
        update: {
          timezone: inputs.timezone,
          windowStart: inputs.windowStart,
          windowEnd: inputs.windowEnd,
          hydrationMl: inputs.hydrationMl,
          hydrationTargetMl: inputs.hydrationTargetMl,
          sleepMinutes: inputs.sleepMinutes,
          sleepQuality: inputs.sleepQuality,
          mood: inputs.mood,
          stress: inputs.stress,
          energy: inputs.energy,
          activityMinutes: inputs.activityMinutes,
          activityTargetMinutes: inputs.activityTargetMinutes,
          nutritionPlannedMeals: inputs.nutritionPlannedMeals,
          nutritionAdherentMeals: inputs.nutritionAdherentMeals,
          weightKg: inputs.weightKg,
          weightTrendKgPerWeek: inputs.weightTrendKgPerWeek,
          consistencyRatio: inputs.consistencyRatio,
          inputProvenance,
          missingData,
        },
      });
      await tx.wellnessScoreSnapshot.upsert({
        where: {
          userId_localDate_algorithmVersion: {
            userId,
            localDate,
            algorithmVersion: result.algorithmVersion,
          },
        },
        create: {
          userId,
          rollupId: rollup.id,
          localDate,
          timezone: inputs.timezone,
          algorithmVersion: result.algorithmVersion,
          score: result.score,
          ...result.dimensions,
          confidence: result.confidence,
          inputProvenance,
          missingData,
          explanation,
        },
        update: {
          rollupId: rollup.id,
          timezone: inputs.timezone,
          score: result.score,
          ...result.dimensions,
          confidence: result.confidence,
          inputProvenance,
          missingData,
          explanation,
        },
      });
    });
  }
}

export class ComputeDailyWellnessScore {
  constructor(private readonly repository: WellnessScoreProjectionRepository) {}

  async execute(userId: string, instant = new Date()): Promise<DailyScoreProjection> {
    const inputs = await this.repository.loadDailyInputs(userId, instant);
    const result = calculateWellnessScore(inputs);
    await this.repository.upsertDailyProjection(userId, inputs, result);
    return { ...result, timezone: inputs.timezone, localDate: inputs.localDate };
  }
}

export const computeDailyWellnessScore = new ComputeDailyWellnessScore(
  new PrismaWellnessScoreProjectionRepository(),
);

export { WELLNESS_ALGORITHM_VERSION };
