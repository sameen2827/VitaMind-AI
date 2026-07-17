import { startOfWeek } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import type {
  AiConversationRepository,
  AnalyticsReadRepository,
  GoalsGamificationRepository,
  ReportsRepository,
  TrackerRepository,
  UserProfileRepository,
} from "@/domain/repositories";
import { projectChallengeProgressValue } from "@/domain/challenge-progress";

export class PrismaUserProfileRepository implements UserProfileRepository {
  async getByUserId(userId: string) {
    const [user, profile, preferences] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true },
      }),
      prisma.profile.findUnique({ where: { userId } }),
      prisma.userPreferences.findUnique({
        where: { userId },
        select: { dietaryRestrictions: true },
      }),
    ]);
    return { user, profile, preferences };
  }

  async emailExists(email: string) {
    return Boolean(await prisma.user.findUnique({ where: { email }, select: { id: true } }));
  }

  async register(input: { name: string; email: string; passwordHash: string }) {
    await prisma.user.create({
      data: {
        ...input,
        preferences: { create: {} },
        consentRecords: {
          create: [
            { type: "TERMS", version: "1.0" },
            { type: "MEDICAL_DISCLAIMER", version: "1.0" },
          ],
        },
      },
    });
  }

  async saveProfile(
    userId: string,
    input: Parameters<UserProfileRepository["saveProfile"]>[1],
  ) {
    const { name, dietaryRestrictions, ...profile } = input;
    await prisma.$transaction(async (tx) => {
      if (name) await tx.user.update({ where: { id: userId }, data: { name } });
      await tx.profile.upsert({
        where: { userId },
        create: {
          userId,
          ...profile,
          healthGoals: profile.healthGoals ?? [],
          onboardingDone: profile.onboardingDone ?? true,
        },
        update: profile,
      });
      if (dietaryRestrictions) {
        await tx.userPreferences.upsert({
          where: { userId },
          create: { userId, dietaryRestrictions },
          update: { dietaryRestrictions },
        });
      }
    });
  }

  async saveJournal(userId: string, input: Parameters<UserProfileRepository["saveJournal"]>[1]) {
    await prisma.wellnessJournal.create({
      data: {
        userId,
        content: input.content,
        mood: input.mood as "GREAT" | "GOOD" | "NEUTRAL" | "LOW" | "VERY_LOW" | undefined,
        tags: input.tags ?? [],
      },
    });
  }

  async recordMedicineSearch(userId: string, query: string) {
    await prisma.medicineSearch.create({ data: { userId, query } });
  }
}

export class PrismaTrackerRepository implements TrackerRepository {
  async addSleep(userId: string, input: Parameters<TrackerRepository["addSleep"]>[1]) {
    await prisma.$transaction(async (tx) => {
      const log = await tx.sleepLog.create({ data: { userId, ...input } });
      await tx.outboxEvent.create({
        data: {
          idempotencyKey: `sleep-log:${log.id}`,
          type: "tracker.sleep.logged",
          aggregateType: "User",
          aggregateId: userId,
          payload: {
            logId: log.id,
            loggedAt: log.loggedAt.toISOString(),
            effectiveAt: input.wakeTime.toISOString(),
          },
        },
      });
    });
  }
  async addWeight(userId: string, input: Parameters<TrackerRepository["addWeight"]>[1]) {
    await prisma.$transaction(async (tx) => {
      const log = await tx.weightLog.create({ data: { userId, ...input } });
      await tx.outboxEvent.create({
        data: {
          idempotencyKey: `weight-log:${log.id}`,
          type: "tracker.weight.logged",
          aggregateType: "User",
          aggregateId: userId,
          payload: { logId: log.id, loggedAt: log.loggedAt.toISOString() },
        },
      });
    });
  }
  async addMood(userId: string, input: Parameters<TrackerRepository["addMood"]>[1]) {
    await prisma.$transaction(async (tx) => {
      const log = await tx.moodLog.create({
        data: {
          userId,
          ...input,
          mood: input.mood as "GREAT" | "GOOD" | "NEUTRAL" | "LOW" | "VERY_LOW",
        },
      });
      await tx.outboxEvent.create({
        data: {
          idempotencyKey: `mood-log:${log.id}`,
          type: "tracker.mood.logged",
          aggregateType: "User",
          aggregateId: userId,
          payload: { logId: log.id, loggedAt: log.loggedAt.toISOString() },
        },
      });
    });
  }
  async addWater(userId: string, amountMl: number) {
    await prisma.$transaction(async (tx) => {
      const log = await tx.waterLog.create({ data: { userId, amountMl } });
      await tx.outboxEvent.create({
        data: {
          idempotencyKey: `water-log:${log.id}`,
          type: "tracker.water.logged",
          aggregateType: "User",
          aggregateId: userId,
          payload: { logId: log.id, loggedAt: log.loggedAt.toISOString() },
        },
      });
    });
  }
  async addBmi(userId: string, input: Parameters<TrackerRepository["addBmi"]>[1]) {
    await prisma.$transaction([
      prisma.bmiRecord.create({ data: { userId, ...input } }),
      prisma.profile.upsert({
        where: { userId },
        create: { userId, heightCm: input.heightCm, onboardingDone: true },
        update: { heightCm: input.heightCm },
      }),
    ]);
  }
  recentSleep(userId: string, limit: number) {
    return prisma.sleepLog.findMany({
      where: { userId },
      orderBy: { loggedAt: "desc" },
      take: limit,
    });
  }
  recentWeight(userId: string, limit: number, ascending = false) {
    return prisma.weightLog.findMany({
      where: { userId },
      orderBy: { loggedAt: ascending ? "asc" : "desc" },
      take: limit,
    });
  }
  waterSince(userId: string, since: Date) {
    return prisma.waterLog.findMany({ where: { userId, loggedAt: { gte: since } } });
  }
}

export class PrismaAiConversationRepository implements AiConversationRepository {
  findConversation(userId: string, conversationId: string) {
    return prisma.aiConversation.findFirst({
      where: { id: conversationId, userId },
      include: { messages: { orderBy: { createdAt: "asc" }, take: 20 } },
    });
  }
  createConversation(userId: string, title: string, firstMessage: string) {
    return prisma.aiConversation.create({
      data: {
        userId,
        title,
        type: "COACH",
        messages: { create: { role: "user", content: firstMessage } },
      },
      include: { messages: true },
    });
  }
  async addMessage(conversationId: string, role: string, content: string, tokens?: number) {
    await prisma.aiMessage.create({ data: { conversationId, role, content, tokens } });
  }
  async createSymptomSession(userId: string, consentVersion: string) {
    const session = await prisma.$transaction(async (tx) => {
      const created = await tx.symptomSession.create({
        data: { userId, disclaimerAcceptedAt: new Date() },
      });
      await tx.consentRecord.create({
        data: { userId, type: "MEDICAL_DISCLAIMER", version: consentVersion },
      });
      return created;
    });
    return session.id;
  }
  async assertSymptomSessionOwner(userId: string, sessionId: string) {
    return Boolean(
      await prisma.symptomSession.findFirst({
        where: { id: sessionId, userId },
        select: { id: true },
      }),
    );
  }
}

export class PrismaReportsRepository implements ReportsRepository {
  list(userId: string, limit = 20) {
    return prisma.weeklyReport.findMany({
      where: { userId },
      orderBy: { weekStart: "desc" },
      take: limit,
    });
  }
  async getPdf(userId: string, reportId: string) {
    const report = await prisma.weeklyReport.findFirst({
      where: { id: reportId, userId },
      include: { artifact: true },
    });
    return report?.artifact?.pdfUrl ?? null;
  }
}

export class PrismaAnalyticsReadRepository implements AnalyticsReadRepository {
  async getDashboardInputs(userId: string, since: Date) {
    const [profile, preferences, sleepLogs, weightLogs, moodLogs, waterLogs, bmiRecord, dailyTip, activeDietPlan, scoreSnapshot] =
      await Promise.all([
        prisma.profile.findUnique({ where: { userId } }),
        prisma.userPreferences.findUnique({
          where: { userId },
          select: { timezone: true },
        }),
        prisma.sleepLog.findMany({ where: { userId, loggedAt: { gte: since } }, orderBy: { loggedAt: "desc" } }),
        prisma.weightLog.findMany({ where: { userId, loggedAt: { gte: since } }, orderBy: { loggedAt: "desc" } }),
        prisma.moodLog.findMany({ where: { userId, loggedAt: { gte: since } }, orderBy: { loggedAt: "desc" } }),
        prisma.waterLog.findMany({ where: { userId, loggedAt: { gte: since } }, orderBy: { loggedAt: "asc" } }),
        prisma.bmiRecord.findFirst({ where: { userId }, orderBy: { calculatedAt: "desc" } }),
        prisma.dailyTip.findFirst({ where: { userId }, orderBy: { generatedAt: "desc" } }),
        prisma.dietPlan.findFirst({ where: { userId, active: true }, include: { meals: true } }),
        prisma.wellnessScoreSnapshot.findFirst({
          where: { userId, algorithmVersion: "wellness-v1" },
          orderBy: { localDate: "desc" },
        }),
      ]);
    return { profile, preferences, sleepLogs, weightLogs, moodLogs, waterLogs, bmiRecord, dailyTip, activeDietPlan, scoreSnapshot };
  }
  async getAnalyticsInputs(userId: string, since: Date) {
    const [weightLogs, sleepLogs, moodLogs, waterLogs, scoreSnapshots] = await Promise.all([
      prisma.weightLog.findMany({ where: { userId, loggedAt: { gte: since } }, orderBy: { loggedAt: "asc" } }),
      prisma.sleepLog.findMany({ where: { userId, loggedAt: { gte: since } }, orderBy: { loggedAt: "asc" } }),
      prisma.moodLog.findMany({ where: { userId, loggedAt: { gte: since } }, orderBy: { loggedAt: "asc" } }),
      prisma.waterLog.findMany({ where: { userId, loggedAt: { gte: since } }, orderBy: { loggedAt: "asc" } }),
      prisma.wellnessScoreSnapshot.findMany({
        where: { userId, algorithmVersion: "wellness-v1", localDate: { gte: since } },
        orderBy: { localDate: "asc" },
      }),
    ]);
    return { weightLogs, sleepLogs, moodLogs, waterLogs, scoreSnapshots };
  }
  async getDashboardSupplement(userId: string) {
    const [profile, dailyTip, quote, insights] = await Promise.all([
      prisma.profile.findUnique({ where: { userId } }),
      prisma.dailyTip.findFirst({ where: { userId }, orderBy: { generatedAt: "desc" } }),
      prisma.dailyQuote.findFirst({ where: { userId }, orderBy: { date: "desc" } }),
      prisma.healthInsight.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 3 }),
    ]);
    return { profile, dailyTip, quote, insights };
  }
  getJournalEntries(userId: string, limit: number) {
    return prisma.wellnessJournal.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: limit });
  }
  getActiveDietPlan(userId: string, planId?: string) {
    return prisma.dietPlan.findFirst({
      where: planId ? { id: planId, userId } : { userId, active: true },
      include: planId ? undefined : { meals: true },
      orderBy: { createdAt: "desc" },
    });
  }
  getActiveExercisePlan(userId: string) {
    return prisma.exercisePlan.findFirst({
      where: { userId, active: true },
      include: { workouts: true },
    });
  }
}

export class PrismaGoalsGamificationRepository implements GoalsGamificationRepository {
  getDailyGoals(userId: string, date: Date) {
    return prisma.dailyGoal.findMany({ where: { userId, date }, orderBy: { type: "asc" } });
  }
  async getGamification(userId: string, weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })) {
    const [streak, achievements, userAchievements, challenges] = await Promise.all([
      prisma.userStreak.findUnique({ where: { userId } }),
      prisma.achievement.findMany({ orderBy: { xpReward: "asc" } }),
      prisma.userAchievement.findMany({ where: { userId }, include: { achievement: true } }),
      prisma.weeklyChallenge.findMany({
        where: { weekStart, active: true },
        include: { progress: { where: { userId } } },
      }),
    ]);
    const unlocked = new Map(userAchievements.map((entry) => [entry.achievementId, entry]));
    return {
      streak: streak ?? { currentStreak: 0, longestStreak: 0 },
      totalXp: userAchievements.reduce((sum, entry) => sum + entry.achievement.xpReward, 0),
      achievements: achievements.map((achievement) => ({
        ...achievement,
        unlocked: unlocked.has(achievement.id),
        unlockedAt: unlocked.get(achievement.id)?.unlockedAt,
      })),
      challenges: challenges.map((challenge) => ({
        ...challenge,
        userProgress: challenge.progress[0] ?? null,
      })),
    };
  }
  async projectChallengeProgress(input: Parameters<GoalsGamificationRepository["projectChallengeProgress"]>[0]) {
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.challengeProjection.createMany({
        data: [{ projectionKey: input.projectionKey, userId: input.userId }],
        skipDuplicates: true,
      });
      if (claimed.count === 0) return { completed: false };
      const challenge = await tx.weeklyChallenge.findFirst({
        where: { slug: { startsWith: input.challengeSlugPrefix }, weekStart, active: true },
      });
      if (!challenge) return { completed: false };
      const before = await tx.userChallengeProgress.findUnique({
        where: { userId_challengeId: { userId: input.userId, challengeId: challenge.id } },
      });
      const projection = projectChallengeProgressValue(
        before
          ? { progress: before.progress, completed: before.status === "COMPLETED" }
          : null,
        input.progress,
        challenge.target,
      );
      const projected = await tx.userChallengeProgress.upsert({
        where: { userId_challengeId: { userId: input.userId, challengeId: challenge.id } },
        create: {
          userId: input.userId,
          challengeId: challenge.id,
          progress: projection.progress,
          status: projection.completed ? "COMPLETED" : "ACTIVE",
          completedAt: projection.completed ? new Date() : null,
        },
        update: {
          progress: projection.progress,
          status: projection.completed ? "COMPLETED" : "ACTIVE",
          completedAt: projection.newlyCompleted ? new Date() : before?.completedAt,
        },
      });
      return {
        completed: projection.newlyCompleted && projected.status === "COMPLETED",
        challengeTitle: challenge.title,
      };
    });
  }
}

export const userProfileRepository = new PrismaUserProfileRepository();
export const trackerRepository = new PrismaTrackerRepository();
export const aiConversationRepository = new PrismaAiConversationRepository();
export const reportsRepository = new PrismaReportsRepository();
export const analyticsReadRepository = new PrismaAnalyticsReadRepository();
export const goalsGamificationRepository = new PrismaGoalsGamificationRepository();
