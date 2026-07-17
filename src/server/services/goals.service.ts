import { startOfDay } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import type { GoalType } from "@prisma/client";
import { projectChallengeProgress, updateStreak } from "./gamification.service";
import { goalsGamificationRepository } from "@/infrastructure/prisma/repositories";
import {
  localDateAt,
  localDateDatabaseValue,
  localDayWindow,
  localWeekWindow,
} from "@/lib/date/user-timezone";

const DEFAULT_GOALS = [
  { type: "WATER" as GoalType, title: "Drink 2.5L water", target: 2500 },
  { type: "SLEEP" as GoalType, title: "Sleep 8 hours", target: 8 },
  { type: "MOOD" as GoalType, title: "Log your mood", target: 1 },
  { type: "EXERCISE" as GoalType, title: "Move for 30 min", target: 30 },
];

export async function ensureDailyGoals(userId: string, date = startOfDay(new Date())) {
  const today = date;

  await prisma.dailyGoal.createMany({
    data: DEFAULT_GOALS.map((goal) => ({
        userId,
        type: goal.type,
        title: goal.title,
        target: goal.target,
        date: today,
    })),
    skipDuplicates: true,
  });
}

export async function syncGoalsFromTrackers(
  userId: string,
  options: { projectionKey?: string } = {},
) {
  const now = new Date();
  const preferences = await prisma.userPreferences.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  const timezone = preferences?.timezone ?? "UTC";
  const dayWindow = localDayWindow(now, timezone);
  const weekWindow = localWeekWindow(now, timezone);
  const today = localDateDatabaseValue(dayWindow.localDate);
  await ensureDailyGoals(userId, today);

  const [waterLogs, sleepLogs, moodLogs, exerciseCompletions, weeklyWater, weeklySleep, weeklyMood, weeklyExercise] = await Promise.all([
    prisma.waterLog.findMany({
      where: { userId, loggedAt: { gte: dayWindow.start, lt: dayWindow.end } },
    }),
    prisma.sleepLog.findMany({
      where: { userId, loggedAt: { gte: dayWindow.start, lt: dayWindow.end } },
    }),
    prisma.moodLog.findMany({
      where: { userId, loggedAt: { gte: dayWindow.start, lt: dayWindow.end } },
    }),
    prisma.habitCompletion.findMany({
      where: { userId, habit: { kind: "EXERCISE" }, occurredAt: { gte: dayWindow.start, lt: dayWindow.end } },
    }),
    prisma.waterLog.findMany({
      where: { userId, loggedAt: { gte: weekWindow.start, lt: weekWindow.end } },
      select: { loggedAt: true, amountMl: true },
    }),
    prisma.sleepLog.findMany({
      where: { userId, loggedAt: { gte: weekWindow.start, lt: weekWindow.end } },
      select: { loggedAt: true },
    }),
    prisma.moodLog.findMany({
      where: { userId, loggedAt: { gte: weekWindow.start, lt: weekWindow.end } },
      select: { loggedAt: true },
    }),
    prisma.habitCompletion.findMany({
      where: { userId, habit: { kind: "EXERCISE" }, occurredAt: { gte: weekWindow.start, lt: weekWindow.end } },
      select: { occurredAt: true, count: true },
    }),
  ]);

  const waterTotal = waterLogs.reduce((a, l) => a + l.amountMl, 0);
  const sleepHours =
    sleepLogs.length > 0
      ? (sleepLogs[0].wakeTime.getTime() - sleepLogs[0].bedTime.getTime()) / 3600000
      : 0;

  await prisma.dailyGoal.updateMany({
    where: { userId, date: today, type: "WATER" },
    data: {
      current: waterTotal,
      completed: waterTotal >= 2500,
    },
  });

  await prisma.dailyGoal.updateMany({
    where: { userId, date: today, type: "SLEEP" },
    data: {
      current: Math.round(sleepHours),
      completed: sleepHours >= 7,
    },
  });

  if (moodLogs.length > 0) {
    await prisma.dailyGoal.updateMany({
      where: { userId, date: today, type: "MOOD" },
      data: { current: 1, completed: true },
    });
  }
  const exerciseMinutes = exerciseCompletions.reduce((sum, entry) => sum + entry.count, 0);
  await prisma.dailyGoal.updateMany({
    where: { userId, date: today, type: "EXERCISE" },
    data: { current: exerciseMinutes, completed: exerciseMinutes >= 30 },
  });

  const key = options.projectionKey ?? `goal-sync:${userId}:${today.toISOString()}`;
  const distinctDays = (dates: Date[]) =>
    new Set(dates.map((date) => localDateAt(date, timezone))).size;
  const waterByDay = new Map<string, number>();
  for (const log of weeklyWater) {
    const day = localDateAt(log.loggedAt, timezone);
    waterByDay.set(day, (waterByDay.get(day) ?? 0) + log.amountMl);
  }
  await Promise.all([
    projectChallengeProgress(
      userId,
      "mood-week",
      distinctDays(weeklyMood.map((log) => log.loggedAt)),
      `${key}:mood`,
    ),
    projectChallengeProgress(
      userId,
      "water-week",
      [...waterByDay.values()].filter((total) => total >= 2000).length,
      `${key}:water`,
    ),
    projectChallengeProgress(
      userId,
      "sleep-week",
      distinctDays(weeklySleep.map((log) => log.loggedAt)),
      `${key}:sleep`,
    ),
    projectChallengeProgress(
      userId,
      "move-week",
      weeklyExercise.reduce((sum, entry) => sum + entry.count, 0),
      `${key}:exercise`,
    ),
  ]);

  await updateStreak(userId);
}

export async function getDailyGoals(userId: string) {
  const today = startOfDay(new Date());
  return goalsGamificationRepository.getDailyGoals(userId, today);
}

export function calculateProfileCompletion(profile: {
  heightCm?: number | null;
  weightKg?: number | null;
  activityLevel?: string | null;
  healthGoals?: string[];
  gender?: string | null;
  dateOfBirth?: Date | null;
  targetWeightKg?: number | null;
} | null): number {
  if (!profile) return 20;
  const fields = [
    profile.heightCm,
    profile.weightKg,
    profile.activityLevel,
    profile.healthGoals?.length,
    profile.gender,
    profile.dateOfBirth,
    profile.targetWeightKg,
  ];
  const filled = fields.filter(Boolean).length;
  return Math.round((filled / fields.length) * 100);
}
