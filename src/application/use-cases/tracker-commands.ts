import { format, startOfDay } from "date-fns";
import type { TrackerRepository } from "@/domain/repositories";
import { trackerRepository } from "@/infrastructure/prisma/repositories";
import { checkAndUnlockAchievements } from "@/server/services/gamification.service";
import { syncGoalsFromTrackers } from "@/server/services/goals.service";

type TrackerKind = "sleep" | "weight" | "mood" | "water";

async function applyTrackerSideEffects(userId: string, kind: TrackerKind, occurredAt = new Date()) {
  const projectionKey = `tracker:${userId}:${kind}:${format(occurredAt, "yyyy-MM-dd")}`;
  await syncGoalsFromTrackers(userId, { projectionKey });
  await checkAndUnlockAchievements(userId);
}

export class TrackerCommands {
  constructor(private readonly trackers: TrackerRepository) {}

  async logSleep(userId: string, input: Parameters<TrackerRepository["addSleep"]>[1]) {
    await this.trackers.addSleep(userId, input);
    await applyTrackerSideEffects(userId, "sleep", input.wakeTime);
  }
  async logWeight(userId: string, input: Parameters<TrackerRepository["addWeight"]>[1]) {
    await this.trackers.addWeight(userId, input);
    await applyTrackerSideEffects(userId, "weight");
  }
  async logMood(userId: string, input: Parameters<TrackerRepository["addMood"]>[1]) {
    await this.trackers.addMood(userId, input);
    await applyTrackerSideEffects(userId, "mood");
  }
  async logWater(userId: string, amountMl: number) {
    await this.trackers.addWater(userId, amountMl);
    await applyTrackerSideEffects(userId, "water");
  }
  async recordBmi(
    userId: string,
    input: { weightKg: number; heightCm: number; bmi: number; category: string },
  ) {
    await this.trackers.addBmi(userId, input);
  }
}

export const trackerCommands = new TrackerCommands(trackerRepository);

export function calculateWaterGoal(weightKg: number, activityLevel: string) {
  const multipliers: Record<string, number> = {
    sedentary: 30,
    light: 33,
    moderate: 35,
    active: 38,
    very_active: 40,
  };
  return Math.round(weightKg * (multipliers[activityLevel] ?? 33));
}

export const commandDate = (date = new Date()) => startOfDay(date);
