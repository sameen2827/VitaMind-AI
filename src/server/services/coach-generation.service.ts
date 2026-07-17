import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  addLocalDays,
  assertTimeZone,
  localDateAt,
  localDateDatabaseValue,
  localWeekWindow,
} from "@/lib/date/user-timezone";
import {
  COACH_ALGORITHM_VERSION,
  DAILY_PROMPT_VERSION,
  NON_DIAGNOSTIC_DISCLAIMER,
  WEEKLY_PROMPT_VERSION,
  generateDailyBriefContent,
  generateWeeklyReflectionContent,
} from "@/domain/coach-generation";
import { developmentQueue } from "@/infrastructure/providers/development-queue";
import { artifactStorage } from "@/infrastructure/providers/artifact-storage";
import { buildWeeklyReflectionPdf } from "./coach-pdf";

export const COACH_QUEUE = "coach-generation";
const DEFAULT_VERSION = 1;

type CoachJobPayload =
  | { type: "DAILY_BRIEF"; targetId: string }
  | { type: "WEEKLY_REFLECTION"; targetId: string };

function json(value: unknown) {
  return value as Prisma.InputJsonValue;
}

function safeTimezone(value: string | null | undefined) {
  try {
    return assertTimeZone(value || "UTC");
  } catch {
    return "UTC";
  }
}

async function userTimezone(userId: string) {
  const preferences = await prisma.userPreferences.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return safeTimezone(preferences?.timezone);
}

async function registerJob(
  userId: string,
  payload: CoachJobPayload,
  idempotencyKey: string,
) {
  const job = await prisma.coachGenerationJob.upsert({
    where: { idempotencyKey },
    create: {
      userId,
      queue: COACH_QUEUE,
      type: payload.type,
      targetId: payload.targetId,
      idempotencyKey,
      payload: json(payload),
    },
    update: {},
  });
  await developmentQueue.enqueue(COACH_QUEUE, { jobId: job.id }, {
    idempotencyKey,
    maxAttempts: job.maxAttempts,
  });
  return job;
}

export async function enqueueDailyBrief(
  userId: string,
  now = new Date(),
  version = DEFAULT_VERSION,
) {
  const timezone = await userTimezone(userId);
  const localDate = localDateAt(now, timezone);
  const dateValue = localDateDatabaseValue(localDate);
  const idempotencyKey = `daily:${userId}:${localDate}:v${version}`;
  const brief = await prisma.dailyCoachBrief.upsert({
    where: { userId_localDate_version: { userId, localDate: dateValue, version } },
    create: {
      userId,
      localDate: dateValue,
      timezone,
      version,
      idempotencyKey,
      promptVersion: DAILY_PROMPT_VERSION,
      algorithmVersion: COACH_ALGORITHM_VERSION,
    },
    update: {},
  });
  const job = await registerJob(userId, {
    type: "DAILY_BRIEF",
    targetId: brief.id,
  }, idempotencyKey);
  return { brief, job };
}

export async function enqueueWeeklyReflection(
  userId: string,
  now = new Date(),
  version = DEFAULT_VERSION,
) {
  const timezone = await userTimezone(userId);
  const window = localWeekWindow(now, timezone);
  const weekStart = localDateDatabaseValue(window.startDate);
  const weekEnd = localDateDatabaseValue(addLocalDays(window.startDate, 6));
  const idempotencyKey = `weekly:${userId}:${window.startDate}:v${version}`;
  const reflection = await prisma.weeklyReflection.upsert({
    where: { userId_weekStart_version: { userId, weekStart, version } },
    create: {
      userId,
      weekStart,
      weekEnd,
      timezone,
      version,
      idempotencyKey,
      promptVersion: WEEKLY_PROMPT_VERSION,
      algorithmVersion: COACH_ALGORITHM_VERSION,
      disclaimer: NON_DIAGNOSTIC_DISCLAIMER,
    },
    update: {},
  });
  const job = await registerJob(userId, {
    type: "WEEKLY_REFLECTION",
    targetId: reflection.id,
  }, idempotencyKey);
  return { reflection, job };
}

async function generateDaily(targetId: string) {
  const brief = await prisma.dailyCoachBrief.findUnique({ where: { id: targetId } });
  if (!brief || brief.status === "READY") return;
  const claimed = await prisma.dailyCoachBrief.updateMany({
    where: {
      id: targetId,
      status: { in: ["QUEUED", "FAILED"] },
      attempts: { lt: brief.maxAttempts },
    },
    data: { status: "GENERATING", attempts: { increment: 1 }, lastError: null },
  });
  if (claimed.count === 0) return;

  const localWeekday = new Date(brief.localDate).getUTCDay();
  const [user, score, dietPlan, exercisePlan, memories, goals] = await Promise.all([
    prisma.user.findUnique({
      where: { id: brief.userId },
      include: { profile: true, preferences: true },
    }),
    prisma.wellnessScoreSnapshot.findFirst({
      where: { userId: brief.userId, localDate: brief.localDate },
      orderBy: { createdAt: "desc" },
    }),
    prisma.dietPlan.findFirst({
      where: { userId: brief.userId, active: true },
      include: { meals: { where: { dayOfWeek: localWeekday }, take: 1 } },
    }),
    prisma.exercisePlan.findFirst({
      where: { userId: brief.userId, active: true },
      include: { workouts: { where: { dayOfWeek: localWeekday }, take: 1 } },
    }),
    prisma.aiMemory.findMany({
      where: {
        userId: brief.userId,
        deletedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      take: 5,
      select: { content: true },
    }),
    prisma.dailyGoal.findMany({
      where: { userId: brief.userId, date: brief.localDate },
      orderBy: { createdAt: "asc" },
      select: { title: true },
    }),
  ]);

  const workout = exercisePlan?.workouts[0];
  const generated = generateDailyBriefContent({
    firstName: user?.name?.split(" ")[0],
    score: score
      ? {
          score: score.score,
          confidence: score.confidence,
          hydration: score.hydration,
          sleep: score.sleep,
          activity: score.activity,
          mental: score.mental,
        }
      : null,
    healthGoals: user?.profile?.healthGoals,
    dietaryRestrictions: user?.preferences?.dietaryRestrictions,
    activeMeal: dietPlan?.meals[0]?.description,
    activeExercise: workout
      ? `${workout.exercise}${workout.durationMin ? ` for ${workout.durationMin} minutes` : ""}.`
      : exercisePlan?.guide,
    memories: memories.map((memory) => memory.content),
    dailyGoals: goals.map((goal) => goal.title),
  });

  await prisma.dailyCoachBrief.update({
    where: { id: brief.id },
    data: {
      status: "READY",
      content: json(generated.content),
      fallbackUsed: generated.fallbackUsed,
      delivery: json({ channel: "dashboard", state: "available" }),
      generatedAt: new Date(),
      lastError: null,
    },
  });
}

const moodValues = {
  VERY_LOW: 1,
  LOW: 2,
  NEUTRAL: 3,
  GOOD: 4,
  GREAT: 5,
} as const;

async function generateWeekly(targetId: string) {
  const reflection = await prisma.weeklyReflection.findUnique({
    where: { id: targetId },
    include: { artifact: true },
  });
  if (!reflection || reflection.status === "READY") return;
  const claimed = await prisma.weeklyReflection.updateMany({
    where: {
      id: targetId,
      status: { in: ["QUEUED", "FAILED"] },
      attempts: { lt: reflection.maxAttempts },
    },
    data: { status: "GENERATING", attempts: { increment: 1 }, lastError: null },
  });
  if (claimed.count === 0) return;

  const window = localWeekWindow(
    new Date(reflection.weekStart.getTime() + 3 * 24 * 60 * 60 * 1000),
    reflection.timezone,
  );
  const [user, snapshots, rollups, moods, sleeps, weights, goals] = await Promise.all([
    prisma.user.findUnique({ where: { id: reflection.userId }, select: { name: true } }),
    prisma.wellnessScoreSnapshot.findMany({
      where: { userId: reflection.userId, localDate: { gte: reflection.weekStart, lte: reflection.weekEnd } },
      orderBy: { localDate: "asc" },
    }),
    prisma.dailyMetricRollup.findMany({
      where: { userId: reflection.userId, localDate: { gte: reflection.weekStart, lte: reflection.weekEnd } },
      orderBy: { localDate: "asc" },
    }),
    prisma.moodLog.findMany({
      where: { userId: reflection.userId, loggedAt: { gte: window.start, lt: window.end } },
      orderBy: { loggedAt: "asc" },
    }),
    prisma.sleepLog.findMany({
      where: { userId: reflection.userId, loggedAt: { gte: window.start, lt: window.end } },
      orderBy: { loggedAt: "asc" },
    }),
    prisma.weightLog.findMany({
      where: { userId: reflection.userId, loggedAt: { gte: window.start, lt: window.end } },
      orderBy: { loggedAt: "asc" },
    }),
    prisma.dailyGoal.findMany({
      where: { userId: reflection.userId, date: { gte: reflection.weekStart, lte: reflection.weekEnd } },
      select: { completed: true },
    }),
  ]);

  const content = generateWeeklyReflectionContent({
    scoreValues: snapshots.flatMap((snapshot) => snapshot.score === null ? [] : [snapshot.score]),
    hydrationValues: rollups.flatMap((rollup) => rollup.hydrationMl === null ? [] : [rollup.hydrationMl]),
    sleepMinutes: sleeps.map((sleep) =>
      Math.max(0, Math.round((sleep.wakeTime.getTime() - sleep.bedTime.getTime()) / 60_000)),
    ),
    moods: moods.map((mood) => moodValues[mood.mood]),
    weightsKg: weights.map((weight) => weight.weightKg),
    completedGoals: goals.filter((goal) => goal.completed).length,
    totalGoals: goals.length,
  });
  const pdf = await buildWeeklyReflectionPdf({
    userName: user?.name ?? "VitaMind user",
    weekLabel: `${window.startDate} to ${addLocalDays(window.startDate, 6)}`,
    content,
  });
  const digest = createHash("sha256").update(pdf).digest("hex");
  const storageKey =
    `weekly/${reflection.userId}/${window.startDate}/v${reflection.version}/${digest}.pdf`;
  const stored = await artifactStorage.put(storageKey, pdf, "application/pdf");
  const artifact = await prisma.artifactMetadata.upsert({
    where: { storageKey },
    create: {
      userId: reflection.userId,
      kind: "WEEKLY_REFLECTION_PDF",
      provider: "local",
      storageKey,
      fileName: `vitamind-weekly-${window.startDate}.pdf`,
      contentType: "application/pdf",
      sizeBytes: stored.size ?? pdf.byteLength,
      checksum: digest,
      metadata: json({ version: reflection.version, weekStart: window.startDate }),
    },
    update: {},
  });

  await prisma.weeklyReflection.update({
    where: { id: reflection.id },
    data: {
      status: "READY",
      content: json(content),
      confidence: content.predictions.confidence,
      artifactId: artifact.id,
      delivery: json({ channel: "reports", state: "available" }),
      generatedAt: new Date(),
      lastError: null,
    },
  });
}

export async function runCoachJob(jobId: string, workerId = `coach-${process.pid}`) {
  const claimed = await prisma.coachGenerationJob.updateMany({
    where: {
      id: jobId,
      status: "QUEUED",
      runAfter: { lte: new Date() },
    },
    data: {
      status: "GENERATING",
      attempts: { increment: 1 },
      lockedAt: new Date(),
      lockedBy: workerId,
      lastError: null,
    },
  });
  if (claimed.count === 0) return { processed: false, retry: false };
  const job = await prisma.coachGenerationJob.findUniqueOrThrow({ where: { id: jobId } });
  const payload = job.payload as unknown as CoachJobPayload;

  try {
    if (payload.type === "DAILY_BRIEF") await generateDaily(payload.targetId);
    else if (payload.type === "WEEKLY_REFLECTION") await generateWeekly(payload.targetId);
    else throw new Error(`Unknown coach job type: ${job.type}`);
    await prisma.coachGenerationJob.update({
      where: { id: job.id },
      data: { status: "READY", completedAt: new Date(), lockedAt: null, lockedBy: null },
    });
    return { processed: true, retry: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown generation error";
    const retry = job.attempts < job.maxAttempts;
    const delayMs = Math.min(60_000, 1000 * 2 ** Math.max(0, job.attempts - 1));
    const runAfter = new Date(Date.now() + delayMs);
    const updateJob = () =>
      prisma.coachGenerationJob.update({
        where: { id: job.id },
        data: {
          status: retry ? "QUEUED" : "FAILED",
          runAfter,
          lastError: message,
          lockedAt: null,
          lockedBy: null,
        },
      });
    if (payload.type === "DAILY_BRIEF") {
      await prisma.$transaction([
        updateJob(),
        prisma.dailyCoachBrief.update({
          where: { id: payload.targetId },
          data: {
            status: retry ? "QUEUED" : "FAILED",
            nextAttemptAt: runAfter,
            lastError: message,
          },
        }),
      ]);
    } else {
      await prisma.$transaction([
        updateJob(),
        prisma.weeklyReflection.update({
          where: { id: payload.targetId },
          data: {
            status: retry ? "QUEUED" : "FAILED",
            nextAttemptAt: runAfter,
            lastError: message,
          },
        }),
      ]);
    }
    return { processed: true, retry, delayMs };
  }
}

export async function drainCoachQueue(limit = 10) {
  const messages = await developmentQueue.receive<{ jobId: string }>(COACH_QUEUE, limit);
  for (const message of messages) {
    const result = await runCoachJob(message.payload.jobId);
    if (result.retry && developmentQueue.retry) {
      await developmentQueue.retry(COACH_QUEUE, message.id, "Generation retry", {
        delayMs: result.delayMs,
      });
    } else {
      await developmentQueue.acknowledge(COACH_QUEUE, message.id);
    }
  }
  return messages.length;
}

export async function runPendingCoachJobs(limit = 25, userId?: string) {
  const jobs = await prisma.coachGenerationJob.findMany({
    where: { status: "QUEUED", runAfter: { lte: new Date() }, ...(userId ? { userId } : {}) },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true },
  });
  for (const job of jobs) await runCoachJob(job.id);
  return jobs.length;
}

export async function retryCoachGeneration(
  userId: string,
  kind: "daily" | "weekly",
  targetId: string,
) {
  const target =
    kind === "daily"
      ? await prisma.dailyCoachBrief.findFirst({ where: { id: targetId, userId } })
      : await prisma.weeklyReflection.findFirst({ where: { id: targetId, userId } });
  if (!target) return null;
  if (target.status !== "FAILED") return { target, jobId: null };
  const job = await prisma.coachGenerationJob.findUnique({
    where: { idempotencyKey: target.idempotencyKey },
  });
  if (!job) return null;
  await prisma.$transaction([
    prisma.coachGenerationJob.update({
      where: { id: job.id },
      data: { status: "QUEUED", attempts: 0, runAfter: new Date(), lastError: null },
    }),
    kind === "daily"
      ? prisma.dailyCoachBrief.update({
          where: { id: target.id },
          data: { status: "QUEUED", attempts: 0, nextAttemptAt: new Date(), lastError: null },
        })
      : prisma.weeklyReflection.update({
          where: { id: target.id },
          data: { status: "QUEUED", attempts: 0, nextAttemptAt: new Date(), lastError: null },
        }),
  ]);
  await developmentQueue.enqueue(COACH_QUEUE, { jobId: job.id }, {
    idempotencyKey: target.idempotencyKey,
    maxAttempts: job.maxAttempts,
  });
  const refreshed =
    kind === "daily"
      ? await prisma.dailyCoachBrief.findUnique({ where: { id: target.id } })
      : await prisma.weeklyReflection.findUnique({ where: { id: target.id } });
  return { target: refreshed, jobId: job.id };
}

export async function getDailyBrief(userId: string, now = new Date()) {
  const timezone = await userTimezone(userId);
  return prisma.dailyCoachBrief.findFirst({
    where: { userId, localDate: localDateDatabaseValue(localDateAt(now, timezone)) },
    orderBy: { version: "desc" },
  });
}

export async function getOrGenerateDailyBrief(userId: string, now = new Date()) {
  const existing = await getDailyBrief(userId, now);
  if (existing?.status === "READY") return existing;
  const queued = await enqueueDailyBrief(userId, now);
  await runCoachJob(queued.job.id);
  return prisma.dailyCoachBrief.findUnique({ where: { id: queued.brief.id } });
}

export function listWeeklyReflections(userId: string, limit = 20) {
  return prisma.weeklyReflection.findMany({
    where: { userId },
    include: { artifact: true },
    orderBy: { weekStart: "desc" },
    take: limit,
  });
}

export async function getReflectionArtifact(userId: string, reflectionId: string) {
  const reflection = await prisma.weeklyReflection.findFirst({
    where: { id: reflectionId, userId, status: "READY" },
    include: { artifact: true },
  });
  if (!reflection?.artifact) return null;
  const bytes = await artifactStorage.get(reflection.artifact.storageKey);
  return bytes ? { bytes, metadata: reflection.artifact } : null;
}
