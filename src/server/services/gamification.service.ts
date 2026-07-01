import { startOfDay, startOfWeek, subDays, isSameDay } from "date-fns";
import { prisma } from "@/lib/db/prisma";

export const ACHIEVEMENTS_SEED = [
  { slug: "first-log", title: "First Step", description: "Log your first health entry", icon: "🎯", xpReward: 10 },
  { slug: "streak-3", title: "On a Roll", description: "3-day activity streak", icon: "🔥", xpReward: 25 },
  { slug: "streak-7", title: "Week Warrior", description: "7-day activity streak", icon: "⚡", xpReward: 50 },
  { slug: "streak-30", title: "Consistency King", description: "30-day streak", icon: "👑", xpReward: 200 },
  { slug: "hydration-hero", title: "Hydration Hero", description: "Hit water goal 5 days", icon: "💧", xpReward: 30 },
  { slug: "sleep-sage", title: "Sleep Sage", description: "Log sleep 7 days", icon: "🌙", xpReward: 40 },
  { slug: "mood-master", title: "Mood Master", description: "Track mood 10 times", icon: "😊", xpReward: 35 },
  { slug: "plan-maker", title: "Plan Maker", description: "Generate first AI plan", icon: "📋", xpReward: 20 },
  { slug: "journal-starter", title: "Mindful Start", description: "Write first journal entry", icon: "📓", xpReward: 15 },
  { slug: "challenge-champ", title: "Challenge Champ", description: "Complete a weekly challenge", icon: "🏆", xpReward: 75 },
] as const;

export const WEEKLY_CHALLENGES_SEED = [
  { slug: "water-week", title: "Hydration Week", description: "Log water 5 days this week", target: 5 },
  { slug: "sleep-week", title: "Sleep Tracker", description: "Log sleep 5 nights", target: 5 },
  { slug: "mood-week", title: "Mood Check-in", description: "Log mood 4 times", target: 4 },
  { slug: "move-week", title: "Movement Week", description: "Complete 3 exercise sessions", target: 3 },
] as const;

export async function ensureGamificationSeed() {
  for (const a of ACHIEVEMENTS_SEED) {
    await prisma.achievement.upsert({
      where: { slug: a.slug },
      create: a,
      update: {},
    });
  }

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  for (const c of WEEKLY_CHALLENGES_SEED) {
    await prisma.weeklyChallenge.upsert({
      where: { slug: `${c.slug}-${weekStart.toISOString().slice(0, 10)}` },
      create: {
        slug: `${c.slug}-${weekStart.toISOString().slice(0, 10)}`,
        title: c.title,
        description: c.description,
        target: c.target,
        weekStart,
      },
      update: {},
    });
  }
}

export async function updateStreak(userId: string) {
  const today = startOfDay(new Date());

  let streak = await prisma.userStreak.findUnique({ where: { userId } });

  if (!streak) {
    try {
      return await prisma.userStreak.create({
        data: { userId, currentStreak: 1, longestStreak: 1, lastActiveAt: today },
      });
    } catch {
      streak = await prisma.userStreak.findUnique({ where: { userId } });
      if (!streak) return null;
    }
  }

  const lastActive = streak.lastActiveAt ? startOfDay(streak.lastActiveAt) : null;
  if (lastActive && isSameDay(lastActive, today)) return streak;

  const yesterday = subDays(today, 1);
  const continued = lastActive && isSameDay(lastActive, yesterday);
  const currentStreak = continued ? streak.currentStreak + 1 : 1;
  const longestStreak = Math.max(streak.longestStreak, currentStreak);

  return prisma.userStreak.update({
    where: { userId },
    data: { currentStreak, longestStreak, lastActiveAt: today },
  });
}

export async function unlockAchievement(userId: string, slug: string) {
  const achievement = await prisma.achievement.findUnique({ where: { slug } });
  if (!achievement) return null;

  return prisma.userAchievement.upsert({
    where: {
      userId_achievementId: {
        userId,
        achievementId: achievement.id,
      },
    },
    create: { userId, achievementId: achievement.id },
    update: {},
    include: { achievement: true },
  }).catch(() => null);
}

export async function checkAndUnlockAchievements(userId: string) {
  await ensureGamificationSeed();
  await updateStreak(userId);

  const [streak, sleepCount, moodCount, waterDays, plans, journals] =
    await Promise.all([
      prisma.userStreak.findUnique({ where: { userId } }),
      prisma.sleepLog.count({ where: { userId } }),
      prisma.moodLog.count({ where: { userId } }),
      prisma.waterLog.groupBy({
        by: ["loggedAt"],
        where: { userId, loggedAt: { gte: subDays(new Date(), 30) } },
      }),
      prisma.dietPlan.count({ where: { userId } }),
      prisma.wellnessJournal.count({ where: { userId } }),
    ]);

  const totalLogs = sleepCount + moodCount + (await prisma.weightLog.count({ where: { userId } }));
  if (totalLogs >= 1) await unlockAchievement(userId, "first-log");
  if (streak && streak.currentStreak >= 3) await unlockAchievement(userId, "streak-3");
  if (streak && streak.currentStreak >= 7) await unlockAchievement(userId, "streak-7");
  if (streak && streak.currentStreak >= 30) await unlockAchievement(userId, "streak-30");
  if (sleepCount >= 7) await unlockAchievement(userId, "sleep-sage");
  if (moodCount >= 10) await unlockAchievement(userId, "mood-master");
  if (plans >= 1) await unlockAchievement(userId, "plan-maker");
  if (journals >= 1) await unlockAchievement(userId, "journal-starter");
  if (waterDays.length >= 5) await unlockAchievement(userId, "hydration-hero");
}

export async function getGamificationData(userId: string) {
  const count = await prisma.achievement.count();
  if (count === 0) await ensureGamificationSeed();

  await updateStreak(userId).catch(() => null);

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const [streak, achievements, userAchievements, challenges] = await Promise.all([
    prisma.userStreak.findUnique({ where: { userId } }),
    prisma.achievement.findMany({ orderBy: { xpReward: "asc" } }),
    prisma.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
    }),
    prisma.weeklyChallenge.findMany({
      where: { weekStart, active: true },
      include: {
        progress: { where: { userId } },
      },
    }),
  ]);

  const unlockedIds = new Set(userAchievements.map((ua) => ua.achievementId));
  const totalXp = userAchievements.reduce((sum, ua) => sum + ua.achievement.xpReward, 0);

  return {
    streak: streak ?? { currentStreak: 0, longestStreak: 0 },
    totalXp,
    achievements: achievements.map((a) => ({
      ...a,
      unlocked: unlockedIds.has(a.id),
      unlockedAt: userAchievements.find((ua) => ua.achievementId === a.id)?.unlockedAt,
    })),
    challenges: challenges.map((c) => ({
      ...c,
      userProgress: c.progress[0] ?? null,
    })),
  };
}

export async function incrementChallengeProgress(
  userId: string,
  challengeSlugPrefix: string,
) {
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const challenge = await prisma.weeklyChallenge.findFirst({
    where: {
      slug: { startsWith: challengeSlugPrefix },
      weekStart,
    },
  });
  if (!challenge) return;

  const progress = await prisma.userChallengeProgress.upsert({
    where: {
      userId_challengeId: { userId, challengeId: challenge.id },
    },
    create: { userId, challengeId: challenge.id, progress: 1 },
    update: { progress: { increment: 1 } },
  });

  if (progress.progress >= challenge.target && progress.status === "ACTIVE") {
    await prisma.userChallengeProgress.update({
      where: { id: progress.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    await unlockAchievement(userId, "challenge-champ");
    await createNotification(userId, "Challenge Complete! 🏆", `You completed: ${challenge.title}`, "achievement");
  }
}

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  type: string,
) {
  return prisma.notification.create({
    data: { userId, title, message, type },
  });
}

export async function getNotifications(userId: string, limit = 10) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getUnreadNotificationCount(userId: string) {
  return prisma.notification.count({ where: { userId, read: false } });
}
