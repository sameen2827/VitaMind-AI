import { startOfDay } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import type { GoalType } from "@prisma/client";
import { incrementChallengeProgress, updateStreak } from "./gamification.service";

const DEFAULT_GOALS = [
  { type: "WATER" as GoalType, title: "Drink 2.5L water", target: 2500 },
  { type: "SLEEP" as GoalType, title: "Sleep 8 hours", target: 8 },
  { type: "MOOD" as GoalType, title: "Log your mood", target: 1 },
  { type: "EXERCISE" as GoalType, title: "Move for 30 min", target: 30 },
];

export async function ensureDailyGoals(userId: string) {
  const today = startOfDay(new Date());

  for (const goal of DEFAULT_GOALS) {
    await prisma.dailyGoal.upsert({
      where: {
        userId_type_date: { userId, type: goal.type, date: today },
      },
      create: {
        userId,
        type: goal.type,
        title: goal.title,
        target: goal.target,
        date: today,
      },
      update: {},
    });
  }
}

export async function syncGoalsFromTrackers(userId: string) {
  const today = startOfDay(new Date());
  await ensureDailyGoals(userId);

  const [waterLogs, sleepLogs, moodLogs] = await Promise.all([
    prisma.waterLog.findMany({
      where: { userId, loggedAt: { gte: today } },
    }),
    prisma.sleepLog.findMany({
      where: { userId, loggedAt: { gte: today } },
    }),
    prisma.moodLog.findMany({
      where: { userId, loggedAt: { gte: today } },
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
    await incrementChallengeProgress(userId, "mood-week");
  }

  if (waterTotal >= 2000) await incrementChallengeProgress(userId, "water-week");
  if (sleepLogs.length > 0) await incrementChallengeProgress(userId, "sleep-week");

  await updateStreak(userId);
}

export async function getDailyGoals(userId: string) {
  await syncGoalsFromTrackers(userId);
  const today = startOfDay(new Date());
  return prisma.dailyGoal.findMany({
    where: { userId, date: today },
    orderBy: { type: "asc" },
  });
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
