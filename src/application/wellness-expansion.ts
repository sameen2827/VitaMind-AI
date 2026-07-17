import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  bodyCompositionSchema,
  completeHabitSchema,
  createGoalSchema,
  createHabitSchema,
  goalProgressSchema,
  notificationPreferencesSchema,
} from "@/lib/contracts/wellness-expansion";
import {
  buildWellnessPrediction,
  calculateBmi,
  goalProgress,
  habitStats,
  isInQuietHours,
  isHabitScheduled,
  ledgerBalances,
  levelForXp,
  nextDeliveryAttempt,
  type PredictionObservation,
} from "@/domain/wellness-expansion";
import { localDateAt, localDateDatabaseValue } from "@/lib/date/user-timezone";

const json = (value: unknown) => value as Prisma.InputJsonValue;

async function timeline(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    key: string;
    type: string;
    title: string;
    summary?: string;
    occurredAt: Date;
    metadata?: unknown;
  },
) {
  await tx.wellnessTimelineEvent.createMany({
    data: [{
      userId: input.userId,
      domainEventKey: input.key,
      type: input.type,
      title: input.title,
      summary: input.summary,
      occurredAt: input.occurredAt,
      metadata: input.metadata ? json(input.metadata) : undefined,
    }],
    skipDuplicates: true,
  });
}

export const wellnessCommands = {
  async createHabit(userId: string, raw: unknown) {
    const input = createHabitSchema.parse(raw);
    return prisma.$transaction(async (tx) => {
      const habit = await tx.habit.create({
        data: { userId, ...input, schedule: json(input.schedule) },
      });
      await timeline(tx, {
        userId,
        key: `habit-created:${habit.id}`,
        type: "habit.created",
        title: `Started habit: ${habit.name}`,
        occurredAt: habit.createdAt,
        metadata: { habitId: habit.id },
      });
      return habit;
    });
  },

  async completeHabit(userId: string, raw: unknown) {
    const input = completeHabitSchema.parse(raw);
    const habit = await prisma.habit.findFirst({ where: { id: input.habitId, userId, active: true } });
    if (!habit) throw new Error("Habit not found");
    const localDate = localDateAt(input.occurredAt, habit.timezone);
    return prisma.$transaction(async (tx) => {
      const inserted = await tx.habitCompletion.createMany({
        data: [{
          userId,
          habitId: habit.id,
          localDate: localDateDatabaseValue(localDate),
          count: input.count,
          occurredAt: input.occurredAt,
          idempotencyKey: input.idempotencyKey,
        }],
        skipDuplicates: true,
      });
      if (inserted.count) {
        await timeline(tx, {
          userId,
          key: `habit-completed:${input.idempotencyKey}`,
          type: "habit.completed",
          title: `Completed ${habit.name}`,
          occurredAt: input.occurredAt,
          metadata: { habitId: habit.id, count: input.count, localDate },
        });
        const activeHabits = await tx.habit.findMany({
          where: { userId, active: true },
          include: { completions: { where: { localDate: localDateDatabaseValue(localDate) } } },
        });
        const scheduled = activeHabits.filter((item) =>
          isHabitScheduled(createHabitSchema.shape.schedule.parse(item.schedule), localDate));
        const completed = scheduled.filter((item) =>
          item.completions.reduce((sum, completion) => sum + completion.count, 0) >= item.targetCount);
        const existing = await tx.wellnessActivityRollup.findUnique({
          where: { userId_localDate: { userId, localDate: localDateDatabaseValue(localDate) } },
        });
        const breakdown = (existing?.breakdown as Record<string, number> | null) ?? {};
        breakdown.habit = (breakdown.habit ?? 0) + 1;
        await tx.wellnessActivityRollup.upsert({
          where: { userId_localDate: { userId, localDate: localDateDatabaseValue(localDate) } },
          create: {
            userId,
            localDate: localDateDatabaseValue(localDate),
            timezone: habit.timezone,
            scheduledCount: scheduled.length,
            completedCount: completed.length,
            completionPct: scheduled.length ? completed.length / scheduled.length * 100 : 0,
            activityCount: 1,
            breakdown,
          },
          update: {
            scheduledCount: scheduled.length,
            completedCount: completed.length,
            completionPct: scheduled.length ? completed.length / scheduled.length * 100 : 0,
            activityCount: { increment: 1 },
            breakdown,
          },
        });
      }
      return { created: inserted.count === 1 };
    });
  },

  async createGoal(userId: string, raw: unknown) {
    const input = createGoalSchema.parse(raw);
    const { milestones, ...goal } = input;
    return prisma.$transaction(async (tx) => {
      const created = await tx.longTermGoal.create({
        data: {
          userId,
          ...goal,
          startDate: localDateDatabaseValue(localDateAt(goal.startDate, "UTC")),
          targetDate: goal.targetDate ? localDateDatabaseValue(localDateAt(goal.targetDate, "UTC")) : undefined,
          milestones: { create: milestones },
        },
        include: { milestones: true },
      });
      await timeline(tx, {
        userId,
        key: `goal-created:${created.id}`,
        type: "goal.created",
        title: `Set goal: ${created.title}`,
        occurredAt: created.createdAt,
        metadata: { goalId: created.id, unit: created.unit, targetValue: created.targetValue },
      });
      return created;
    });
  },

  async recordGoalProgress(userId: string, raw: unknown) {
    const input = goalProgressSchema.parse(raw);
    const goal = await prisma.longTermGoal.findFirst({ where: { id: input.goalId, userId } });
    if (!goal) throw new Error("Goal not found");
    return prisma.$transaction(async (tx) => {
      const inserted = await tx.goalProgressEvent.createMany({
        data: [{ goalId: goal.id, value: input.value, measuredAt: input.measuredAt, note: input.note, idempotencyKey: input.idempotencyKey }],
        skipDuplicates: true,
      });
      if (inserted.count) {
        await timeline(tx, {
          userId,
          key: `goal-progress:${input.idempotencyKey}`,
          type: "goal.progressed",
          title: `Updated ${goal.title}`,
          summary: `${input.value} ${goal.unit}`,
          occurredAt: input.measuredAt,
          metadata: { goalId: goal.id, value: input.value },
        });
      }
      return { created: inserted.count === 1 };
    });
  },

  async recordBodyComposition(userId: string, raw: unknown) {
    const input = bodyCompositionSchema.parse(raw);
    const { heightCm, ...measurement } = input;
    return prisma.$transaction(async (tx) => {
      const created = await tx.bodyCompositionMeasurement.create({
        data: { userId, ...measurement, bmi: calculateBmi(input.weightKg, heightCm) },
      });
      await timeline(tx, {
        userId,
        key: `body-measurement:${created.id}`,
        type: "body.measured",
        title: "Recorded body composition",
        occurredAt: created.measuredAt,
        metadata: { measurementId: created.id },
      });
      return created;
    });
  },

  async saveNotificationPreferences(userId: string, raw: unknown) {
    const input = notificationPreferencesSchema.parse(raw);
    return prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...input, categories: json(input.categories) },
      update: { ...input, categories: json(input.categories) },
    });
  },

  async awardCurrency(userId: string, input: {
    currency: "XP" | "COIN";
    amount: number;
    reason: string;
    idempotencyKey: string;
    transactionId: string;
    referenceType?: string;
    referenceId?: string;
  }) {
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0) throw new Error("Award amount must be a positive integer");
    return prisma.wellnessLedgerEntry.createMany({
      data: [{ userId, ...input, occurredAt: new Date() }],
      skipDuplicates: true,
    });
  },

  async redeemReward(userId: string, rewardId: string, transactionId: string) {
    return prisma.$transaction(async (tx) => {
      const reward = await tx.reward.findFirst({ where: { id: rewardId, active: true } });
      if (!reward) throw new Error("Reward not found");
      const entries = await tx.wellnessLedgerEntry.findMany({ where: { userId, currency: "COIN" } });
      const balance = entries.reduce((sum, entry) => sum + entry.amount, 0);
      if (balance < reward.coinCost) throw new Error("Insufficient coin balance");
      const claimed = await tx.rewardRedemption.createMany({
        data: [{ userId, rewardId, transactionId }],
        skipDuplicates: true,
      });
      if (!claimed.count) return { created: false };
      await tx.wellnessLedgerEntry.create({
        data: {
          userId,
          idempotencyKey: `reward-redemption:${transactionId}`,
          transactionId,
          currency: "COIN",
          amount: -reward.coinCost,
          reason: "REWARD_REDEMPTION",
          referenceType: "Reward",
          referenceId: reward.id,
          occurredAt: new Date(),
        },
      });
      return { created: true };
    });
  },
};

export async function getWellnessExpansion(userId: string, now = new Date()) {
  const [habits, goals, body, timelineEvents, rollups, ledger, rewards, redemptions, badges, season, predictions, notificationPreference, notificationSchedules] =
    await Promise.all([
      prisma.habit.findMany({
        where: { userId, active: true },
        include: { completions: { orderBy: { occurredAt: "desc" }, take: 180 } },
        orderBy: { createdAt: "asc" },
      }),
      prisma.longTermGoal.findMany({
        where: { userId },
        include: { milestones: true, progress: { orderBy: { measuredAt: "asc" } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.bodyCompositionMeasurement.findMany({ where: { userId }, orderBy: { measuredAt: "desc" }, take: 30 }),
      prisma.wellnessTimelineEvent.findMany({ where: { userId }, orderBy: { occurredAt: "desc" }, take: 50 }),
      prisma.wellnessActivityRollup.findMany({ where: { userId }, orderBy: { localDate: "desc" }, take: 365 }),
      prisma.wellnessLedgerEntry.findMany({ where: { userId }, orderBy: { occurredAt: "desc" }, take: 500 }),
      prisma.reward.findMany({ where: { active: true }, orderBy: { coinCost: "asc" } }),
      prisma.rewardRedemption.findMany({ where: { userId }, include: { reward: true }, orderBy: { redeemedAt: "desc" } }),
      prisma.badgeAward.findMany({ where: { userId }, include: { badge: true }, orderBy: { awardedAt: "desc" } }),
      prisma.seasonParticipant.findFirst({ where: { userId, season: { startsAt: { lte: now }, endsAt: { gt: now } } }, include: { season: true } }),
      prisma.wellnessPrediction.findMany({ where: { userId, expiresAt: { gt: now } }, orderBy: { generatedAt: "desc" } }),
      prisma.notificationPreference.findUnique({ where: { userId } }),
      prisma.notificationSchedule.findMany({ where: { userId, active: true }, orderBy: { nextRunAt: "asc" } }),
    ]);
  const from = localDateAt(new Date(now.getTime() - 89 * 86_400_000), "UTC");
  const through = localDateAt(now, "UTC");
  const balances = ledgerBalances(ledger.map((entry) => ({
    idempotencyKey: entry.idempotencyKey,
    transactionId: entry.transactionId,
    currency: entry.currency as "XP" | "COIN",
    amount: entry.amount,
  })));
  return {
    habits: habits.map((habit) => ({
      ...habit,
      stats: habitStats(
        createHabitSchema.shape.schedule.parse(habit.schedule),
        habit.targetCount,
        habit.completions.map((entry) => ({ localDate: entry.localDate.toISOString().slice(0, 10), count: entry.count })),
        from,
        through,
      ),
    })),
    goals: goals.map((goal) => ({
      ...goal,
      summary: goalProgress({
        startValue: goal.startValue,
        targetValue: goal.targetValue,
        direction: goal.direction as "INCREASE" | "DECREASE",
        events: goal.progress,
      }),
    })),
    body,
    timeline: timelineEvents,
    rollups,
    gamification: { balances, level: levelForXp(balances.XP), ledger, rewards, redemptions, badges, season },
    predictions,
    notificationPreference,
    notificationSchedules,
  };
}

export async function generatePrediction(userId: string, now = new Date()) {
  const rollups = await prisma.wellnessActivityRollup.findMany({
    where: { userId, localDate: { gte: new Date(now.getTime() - 60 * DAY_MS) } },
    orderBy: { localDate: "asc" },
  });
  const observations: PredictionObservation[] = rollups.map((item) => ({
    sourceId: item.id,
    measuredAt: item.localDate,
    value: item.completionPct,
  }));
  const prediction = buildWellnessPrediction("CONSISTENCY_TREND", observations, now);
  if (!prediction) return null;
  return prisma.wellnessPrediction.create({
    data: { userId, ...prediction, prediction: json(prediction.prediction), evidence: json(prediction.evidence) },
  });
}

const DAY_MS = 86_400_000;

export interface PushDeliveryAdapter {
  readonly provider: string;
  send(input: { userId: string; title: string; body: string; idempotencyKey: string }): Promise<{ providerRef: string }>;
}

export async function generateSmartNotificationRules(userId: string, now = new Date()) {
  const preferences = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (!preferences?.smartRulesEnabled) return [];
  const habits = await prisma.habit.findMany({ where: { userId, active: true }, select: { id: true, name: true } });
  return Promise.all(habits.map((habit) => prisma.notificationSchedule.upsert({
    where: { id: `smart-habit-${habit.id}` },
    create: {
      id: `smart-habit-${habit.id}`,
      userId,
      type: "HABIT_REMINDER",
      title: habit.name,
      body: `A gentle reminder for your ${habit.name} habit.`,
      channel: preferences.pushEnabled ? "PUSH" : "IN_APP",
      schedule: json({ frequency: "DAILY", localTime: "18:00" }),
      nextRunAt: now,
      smartRule: true,
    },
    update: { active: true },
  })));
}

/** Explicit scheduler command; never called by a GET/read model. */
export async function enqueueDueNotifications(now = new Date(), limit = 100) {
  const schedules = await prisma.notificationSchedule.findMany({
    where: { active: true, nextRunAt: { lte: now } },
    include: { user: { include: { notificationPreference: true } } },
    orderBy: { nextRunAt: "asc" },
    take: limit,
  });
  for (const schedule of schedules) {
    const preference = schedule.user.notificationPreference;
    await prisma.$transaction(async (tx) => {
      if (schedule.channel === "IN_APP" && preference?.inAppEnabled !== false) {
        const notification = await tx.notification.create({
          data: { userId: schedule.userId, title: schedule.title, message: schedule.body, type: schedule.type },
        });
        await tx.notificationDeliveryAttempt.createMany({
          data: [{
            userId: schedule.userId,
            scheduleId: schedule.id,
            notificationId: notification.id,
            idempotencyKey: `notification:${schedule.id}:${schedule.nextRunAt.toISOString()}:in-app`,
            channel: "IN_APP",
            provider: "internal",
            status: "DELIVERED",
            attempt: 1,
            nextAttemptAt: now,
            deliveredAt: now,
          }],
          skipDuplicates: true,
        });
      } else {
        await tx.notificationDeliveryAttempt.createMany({
          data: [{
            userId: schedule.userId,
            scheduleId: schedule.id,
            idempotencyKey: `notification:${schedule.id}:${schedule.nextRunAt.toISOString()}:${schedule.channel.toLowerCase()}`,
            channel: schedule.channel,
            provider: "configured-adapter",
            nextAttemptAt: now,
          }],
          skipDuplicates: true,
        });
      }
      await tx.notificationSchedule.update({
        where: { id: schedule.id },
        data: { lastRunAt: now, nextRunAt: new Date(schedule.nextRunAt.getTime() + DAY_MS) },
      });
    });
  }
  return schedules.length;
}

export async function runNotificationWorker(adapter: PushDeliveryAdapter, now = new Date(), limit = 50) {
  const attempts = await prisma.notificationDeliveryAttempt.findMany({
    where: { status: { in: ["PENDING", "RETRY"] }, nextAttemptAt: { lte: now } },
    include: { schedule: true, user: { include: { notificationPreference: true } } },
    orderBy: { nextAttemptAt: "asc" },
    take: limit,
  });
  for (const item of attempts) {
    const preference = item.user.notificationPreference;
    const localTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: preference?.timezone ?? "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(now);
    if (preference?.quietHoursEnabled && preference.quietStart && preference.quietEnd &&
        isInQuietHours(localTime, preference.quietStart, preference.quietEnd)) {
      await prisma.notificationDeliveryAttempt.update({
        where: { id: item.id },
        data: { status: "RETRY", nextAttemptAt: new Date(now.getTime() + 60 * 60_000) },
      });
      continue;
    }
    try {
      const result = await adapter.send({
        userId: item.userId,
        title: item.schedule?.title ?? "VitaMind reminder",
        body: item.schedule?.body ?? "You have a wellness reminder.",
        idempotencyKey: item.idempotencyKey,
      });
      await prisma.notificationDeliveryAttempt.update({
        where: { id: item.id },
        data: { status: "DELIVERED", attempt: { increment: 1 }, providerRef: result.providerRef, deliveredAt: now },
      });
    } catch (error) {
      const attempt = item.attempt + 1;
      const retryAt = nextDeliveryAttempt(attempt, now, item.maxAttempts);
      await prisma.notificationDeliveryAttempt.update({
        where: { id: item.id },
        data: {
          status: retryAt ? "RETRY" : "FAILED",
          attempt,
          nextAttemptAt: retryAt ?? now,
          lastError: error instanceof Error ? error.message : String(error),
        },
      });
    }
  }
  return attempts.length;
}
