import { subDays, format, startOfWeek, startOfMonth } from "date-fns";
import { prisma } from "@/lib/db/prisma";

export async function getDashboardStats(userId: string) {
  const sevenDaysAgo = subDays(new Date(), 7);

  const [
    profile,
    sleepLogs,
    weightLogs,
    moodLogs,
    waterLogs,
    bmiRecords,
    dailyTip,
    activeDietPlan,
  ] = await Promise.all([
    prisma.profile.findUnique({ where: { userId } }),
    prisma.sleepLog.findMany({
      where: { userId, loggedAt: { gte: sevenDaysAgo } },
      orderBy: { loggedAt: "desc" },
    }),
    prisma.weightLog.findMany({
      where: { userId, loggedAt: { gte: sevenDaysAgo } },
      orderBy: { loggedAt: "desc" },
    }),
    prisma.moodLog.findMany({
      where: { userId, loggedAt: { gte: sevenDaysAgo } },
      orderBy: { loggedAt: "desc" },
    }),
    prisma.waterLog.findMany({
      where: { userId, loggedAt: { gte: sevenDaysAgo } },
      orderBy: { loggedAt: "asc" },
    }),
    prisma.bmiRecord.findFirst({
      where: { userId },
      orderBy: { calculatedAt: "desc" },
    }),
    prisma.dailyTip.findFirst({
      where: { userId },
      orderBy: { generatedAt: "desc" },
    }),
    prisma.dietPlan.findFirst({
      where: { userId, active: true },
      include: { meals: true },
    }),
  ]);

  const avgSleep =
    sleepLogs.length > 0
      ? sleepLogs.reduce((acc, log) => {
          const hours =
            (log.wakeTime.getTime() - log.bedTime.getTime()) / (1000 * 60 * 60);
          return acc + hours;
        }, 0) / sleepLogs.length
      : 0;

  const moodScores: Record<string, number> = {
    GREAT: 5,
    GOOD: 4,
    NEUTRAL: 3,
    LOW: 2,
    VERY_LOW: 1,
  };
  const avgMood =
    moodLogs.length > 0
      ? moodLogs.reduce((acc, log) => acc + moodScores[log.mood], 0) /
        moodLogs.length
      : 3;

  const chartLabels = Array.from({ length: 7 }, (_, i) =>
    format(subDays(new Date(), 6 - i), "EEE"),
  );

  const todayKey = format(new Date(), "yyyy-MM-dd");
  const waterToday = waterLogs
    .filter((log) => format(log.loggedAt, "yyyy-MM-dd") === todayKey)
    .reduce((acc, log) => acc + log.amountMl, 0);
  const waterGoal = 2500;

  const waterChart = chartLabels.map((_, i) => {
    const day = subDays(new Date(), 6 - i);
    const dayKey = format(day, "yyyy-MM-dd");
    return waterLogs
      .filter((log) => format(log.loggedAt, "yyyy-MM-dd") === dayKey)
      .reduce((acc, log) => acc + log.amountMl, 0);
  });

  const waterWeekTotal = waterChart.reduce((acc, ml) => acc + ml, 0);

  const latestWeight = weightLogs[0]?.weightKg ?? null;
  const caloriesToday =
    activeDietPlan?.meals
      .filter((m) => m.dayOfWeek === new Date().getDay())
      .reduce((acc, m) => acc + (m.calories ?? 0), 0) ?? 0;

  const wellnessScore = calculateWellnessScore({
    sleepAvg: avgSleep,
    moodAvg: avgMood,
    waterPct: Math.min(waterToday / waterGoal, 1),
    hasRecentLogs: sleepLogs.length + moodLogs.length > 0,
  });

  const weightChart = chartLabels.map((_, i) => {
    const day = subDays(new Date(), 6 - i);
    const log = weightLogs.find(
      (l) => format(l.loggedAt, "yyyy-MM-dd") === format(day, "yyyy-MM-dd"),
    );
    return log?.weightKg ?? 0;
  });

  const sleepChart = chartLabels.map((_, i) => {
    const day = subDays(new Date(), 6 - i);
    const log = sleepLogs.find(
      (l) => format(l.loggedAt, "yyyy-MM-dd") === format(day, "yyyy-MM-dd"),
    );
    if (!log) return 0;
    return (
      (log.wakeTime.getTime() - log.bedTime.getTime()) / (1000 * 60 * 60)
    );
  });

  return {
    wellnessScore,
    avgSleep: avgSleep.toFixed(1),
    latestWeight,
    bmi: bmiRecords?.bmi ?? null,
    bmiCategory: bmiRecords?.category ?? null,
    waterToday,
    waterGoal,
    waterWeekTotal,
    caloriesToday,
    dailyTip,
    chartLabels,
    weightChart,
    sleepChart,
    waterChart,
    profile,
  };
}

function calculateWellnessScore({
  sleepAvg,
  moodAvg,
  waterPct,
  hasRecentLogs,
}: {
  sleepAvg: number;
  moodAvg: number;
  waterPct: number;
  hasRecentLogs: boolean;
}) {
  if (!hasRecentLogs) return 50;

  const sleepScore = Math.min((sleepAvg / 8) * 100, 100) * 0.3;
  const moodScore = (moodAvg / 5) * 100 * 0.3;
  const waterScore = waterPct * 100 * 0.2;
  const engagementScore = 20;

  return Math.round(sleepScore + moodScore + waterScore + engagementScore);
}

export async function getAnalyticsData(userId: string, days = 30) {
  const since = subDays(new Date(), days);

  const [weightLogs, sleepLogs, moodLogs, waterLogs] = await Promise.all([
    prisma.weightLog.findMany({
      where: { userId, loggedAt: { gte: since } },
      orderBy: { loggedAt: "asc" },
    }),
    prisma.sleepLog.findMany({
      where: { userId, loggedAt: { gte: since } },
      orderBy: { loggedAt: "asc" },
    }),
    prisma.moodLog.findMany({
      where: { userId, loggedAt: { gte: since } },
      orderBy: { loggedAt: "asc" },
    }),
    prisma.waterLog.findMany({
      where: { userId, loggedAt: { gte: since } },
      orderBy: { loggedAt: "asc" },
    }),
  ]);

  return { weightLogs, sleepLogs, moodLogs, waterLogs };
}

export { startOfWeek, startOfMonth, format, subDays };
