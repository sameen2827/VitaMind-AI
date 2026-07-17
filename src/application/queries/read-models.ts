import { startOfWeek, subDays } from "date-fns";
import { calculateWellnessScore } from "@/domain/wellness-score";
import { addLocalDays, localDateAt } from "@/lib/date/user-timezone";
import {
  analyticsReadRepository,
  goalsGamificationRepository,
  reportsRepository,
  trackerRepository,
  userProfileRepository,
} from "@/infrastructure/prisma/repositories";

type SleepLog = { bedTime: Date; wakeTime: Date; loggedAt: Date };
type WeightLog = { weightKg: number; loggedAt: Date };
type MoodLog = { mood: string; loggedAt: Date };
type WaterLog = { amountMl: number; loggedAt: Date };
type Meal = { dayOfWeek: number; calories: number | null };
type ScoreSnapshot = {
  localDate: Date;
  algorithmVersion: string;
  score: number | null;
  physical: number | null;
  mental: number | null;
  nutrition: number | null;
  hydration: number | null;
  sleep: number | null;
  activity: number | null;
  consistency: number | null;
  confidence: number;
  missingData: unknown;
  explanation: unknown;
};

export async function getDashboardStats(userId: string, now = new Date()) {
  const input = await analyticsReadRepository.getDashboardInputs(userId, subDays(now, 8));
  const sleepLogs = input.sleepLogs as SleepLog[];
  const weightLogs = input.weightLogs as WeightLog[];
  const moodLogs = input.moodLogs as MoodLog[];
  const waterLogs = input.waterLogs as WaterLog[];
  const bmiRecord = input.bmiRecord as { bmi: number; category: string } | null;
  const activeDietPlan = input.activeDietPlan as { meals: Meal[] } | null;
  const timezone =
    (input.preferences as { timezone?: string } | null)?.timezone ?? "UTC";
  const scoreSnapshot = (input.scoreSnapshot as ScoreSnapshot | null) ?? null;
  const moodScores: Record<string, number> = { GREAT: 5, GOOD: 4, NEUTRAL: 3, LOW: 2, VERY_LOW: 1 };
  const avgSleep = sleepLogs.length
    ? sleepLogs.reduce((sum, log) => sum + (log.wakeTime.getTime() - log.bedTime.getTime()) / 3_600_000, 0) /
      sleepLogs.length
    : 0;
  const avgMood = moodLogs.length
    ? moodLogs.reduce((sum, log) => sum + (moodScores[log.mood] ?? 3), 0) / moodLogs.length
    : 3;
  const today = localDateAt(now, timezone);
  const chartDates = Array.from({ length: 7 }, (_, index) =>
    addLocalDays(today, index - 6),
  );
  const chartLabels = chartDates.map((date) =>
    new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(
      new Date(`${date}T12:00:00Z`),
    ),
  );
  const valueByDay = <T>(
    logs: T[],
    day: string,
    date: (entry: T) => Date,
    read: (entry: T) => number,
    reduce = false,
  ) => {
    const matches = logs.filter((entry) => localDateAt(date(entry), timezone) === day);
    return reduce ? matches.reduce((sum, entry) => sum + read(entry), 0) : matches[0] ? read(matches[0]) : 0;
  };
  const waterChart = chartDates.map((date) =>
    valueByDay(waterLogs, date, (entry) => entry.loggedAt, (entry) => entry.amountMl, true),
  );
  const weightChart = chartDates.map((date) =>
    valueByDay(weightLogs, date, (entry) => entry.loggedAt, (entry) => entry.weightKg),
  );
  const sleepChart = chartDates.map((date) =>
    valueByDay(sleepLogs, date, (entry) => entry.wakeTime, (entry) => (entry.wakeTime.getTime() - entry.bedTime.getTime()) / 3_600_000),
  );
  const waterToday = valueByDay(waterLogs, today, (entry) => entry.loggedAt, (entry) => entry.amountMl, true);
  const compatibilityScore = calculateWellnessScore({
    hydrationMl: waterToday || null,
    hydrationTargetMl: 2500,
    sleepMinutes: sleepLogs.length ? avgSleep * 60 : null,
    mood: moodLogs.length ? avgMood : null,
  });
  const snapshotExplanation = Array.isArray(scoreSnapshot?.explanation)
    ? scoreSnapshot.explanation.filter((value): value is string => typeof value === "string")
    : [];
  const scoreDetails = scoreSnapshot
    ? {
        source: "snapshot" as const,
        algorithmVersion: scoreSnapshot.algorithmVersion,
        localDate: scoreSnapshot.localDate.toISOString().slice(0, 10),
        score: scoreSnapshot.score,
        confidence: scoreSnapshot.confidence,
        dimensions: {
          physical: scoreSnapshot.physical,
          mental: scoreSnapshot.mental,
          nutrition: scoreSnapshot.nutrition,
          hydration: scoreSnapshot.hydration,
          sleep: scoreSnapshot.sleep,
          activity: scoreSnapshot.activity,
          consistency: scoreSnapshot.consistency,
        },
        missingData: scoreSnapshot.missingData,
        explanation: snapshotExplanation,
      }
    : {
        source: "compatibility" as const,
        algorithmVersion: compatibilityScore.algorithmVersion,
        localDate: today,
        score: compatibilityScore.score,
        confidence: compatibilityScore.confidence,
        dimensions: compatibilityScore.dimensions,
        missingData: compatibilityScore.missingData,
        explanation: [
          "Compatibility estimate from existing logs; a canonical daily snapshot has not been projected yet.",
          ...compatibilityScore.explanation,
        ],
      };
  return {
    wellnessScore: scoreDetails.score,
    scoreDetails,
    avgSleep: avgSleep.toFixed(1),
    latestWeight: weightLogs[0]?.weightKg ?? null,
    bmi: bmiRecord?.bmi ?? null,
    bmiCategory: bmiRecord?.category ?? null,
    waterToday,
    waterGoal: 2500,
    waterWeekTotal: waterChart.reduce((sum, value) => sum + value, 0),
    caloriesToday:
      activeDietPlan?.meals
        .filter((meal) => meal.dayOfWeek === new Date(`${today}T12:00:00Z`).getUTCDay())
        .reduce((sum, meal) => sum + (meal.calories ?? 0), 0) ?? 0,
    dailyTip: input.dailyTip ?? null,
    chartLabels,
    weightChart,
    sleepChart,
    waterChart,
    profile: input.profile ?? null,
  };
}

export async function getAnalyticsData(userId: string, days = 30, now = new Date()) {
  return analyticsReadRepository.getAnalyticsInputs(userId, subDays(now, days)) as Promise<{
    weightLogs: Array<{ weightKg: number; loggedAt: Date }>;
    sleepLogs: Array<{ bedTime: Date; wakeTime: Date; loggedAt: Date }>;
    moodLogs: Array<{ mood: string; energy: number; stress: number; loggedAt: Date }>;
    waterLogs: Array<{ amountMl: number; loggedAt: Date }>;
    scoreSnapshots: ScoreSnapshot[];
  }>;
}

export const getProfileReadModel = (userId: string) => userProfileRepository.getByUserId(userId);
export const getRecentSleep = (userId: string, limit = 7) => trackerRepository.recentSleep(userId, limit);
export const getRecentWeight = (userId: string, limit = 30, ascending = false) =>
  trackerRepository.recentWeight(userId, limit, ascending);
export const getWaterSince = (userId: string, since: Date) => trackerRepository.waterSince(userId, since);
export const getJournalEntries = (userId: string, limit = 20) =>
  analyticsReadRepository.getJournalEntries(userId, limit);
export const getActiveDietPlan = (userId: string, planId?: string) =>
  analyticsReadRepository.getActiveDietPlan(userId, planId);
export const getActiveExercisePlan = (userId: string) =>
  analyticsReadRepository.getActiveExercisePlan(userId);
export const getReports = (userId: string, limit = 20) => reportsRepository.list(userId, limit);
export const getGamificationData = (userId: string, now = new Date()) =>
  goalsGamificationRepository.getGamification(
    userId,
    startOfWeek(now, { weekStartsOn: 1 }),
  );
export const getDailyGoals = (userId: string, date: Date) =>
  goalsGamificationRepository.getDailyGoals(userId, date);
export const getDashboardSupplement = (userId: string) =>
  analyticsReadRepository.getDashboardSupplement(userId);
