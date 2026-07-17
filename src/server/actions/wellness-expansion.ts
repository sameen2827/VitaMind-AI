"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth/session";
import {
  generatePrediction,
  generateSmartNotificationRules,
  wellnessCommands,
} from "@/application/wellness-expansion";

export type WellnessActionState = { success?: boolean; error?: string };

async function run(command: (userId: string) => Promise<unknown>, paths: string[]): Promise<WellnessActionState> {
  try {
    const session = await requireAuth();
    await command(session.user.id);
    paths.forEach((path) => revalidatePath(path));
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to save." };
  }
}

export async function createHabitAction(_: WellnessActionState, form: FormData) {
  return run((userId) => wellnessCommands.createHabit(userId, {
    name: form.get("name"),
    description: form.get("description") || undefined,
    kind: form.get("kind") || "CUSTOM",
    schedule: form.get("frequency") === "WEEKLY"
      ? { frequency: "WEEKLY", daysOfWeek: form.getAll("daysOfWeek").map(Number) }
      : { frequency: "DAILY" },
    targetCount: form.get("targetCount") || 1,
    timezone: form.get("timezone") || "UTC",
  }), ["/habits", "/dashboard", "/timeline"]);
}

export async function completeHabitAction(habitId: string) {
  return run((userId) => wellnessCommands.completeHabit(userId, {
    habitId,
    occurredAt: new Date(),
    count: 1,
    idempotencyKey: `habit:${habitId}:${crypto.randomUUID()}`,
  }), ["/habits", "/dashboard", "/timeline"]);
}

export async function createGoalAction(_: WellnessActionState, form: FormData) {
  return run((userId) => wellnessCommands.createGoal(userId, {
    title: form.get("title"),
    unit: form.get("unit"),
    direction: form.get("direction"),
    startValue: form.get("startValue"),
    targetValue: form.get("targetValue"),
    startDate: form.get("startDate"),
    targetDate: form.get("targetDate") || undefined,
    milestones: [],
  }), ["/goals", "/dashboard", "/timeline"]);
}

export async function recordGoalProgressAction(goalId: string, form: FormData) {
  return run((userId) => wellnessCommands.recordGoalProgress(userId, {
    goalId,
    value: form.get("value"),
    measuredAt: new Date(),
    note: form.get("note") || undefined,
    idempotencyKey: `goal:${goalId}:${crypto.randomUUID()}`,
  }), ["/goals", "/dashboard", "/timeline"]);
}

export async function recordBodyCompositionAction(_: WellnessActionState, form: FormData) {
  const fields = ["weightKg", "bodyFatPct", "muscleMassKg", "waistCm", "chestCm", "hipCm", "neckCm", "armCm", "heightCm"];
  return run((userId) => wellnessCommands.recordBodyComposition(userId, {
    measuredAt: new Date(),
    ...Object.fromEntries(fields.map((field) => [field, form.get(field) || undefined])),
    notes: form.get("notes") || undefined,
  }), ["/body-composition", "/dashboard", "/timeline"]);
}

export async function generatePredictionAction() {
  return run((userId) => generatePrediction(userId), ["/insights", "/dashboard"]);
}

export async function saveNotificationPreferencesAction(_: WellnessActionState, form: FormData) {
  const checked = (name: string) => form.get(name) === "on";
  return run(async (userId) => {
    await wellnessCommands.saveNotificationPreferences(userId, {
      inAppEnabled: checked("inAppEnabled"),
      pushEnabled: checked("pushEnabled"),
      emailEnabled: checked("emailEnabled"),
      quietHoursEnabled: checked("quietHoursEnabled"),
      quietStart: form.get("quietStart") || undefined,
      quietEnd: form.get("quietEnd") || undefined,
      timezone: form.get("timezone") || "UTC",
      smartRulesEnabled: checked("smartRulesEnabled"),
      categories: { habits: checked("categoryHabits"), goals: checked("categoryGoals"), insights: checked("categoryInsights") },
    });
    await generateSmartNotificationRules(userId);
  }, ["/settings/notifications"]);
}

export async function redeemRewardAction(rewardId: string) {
  return run((userId) => wellnessCommands.redeemReward(userId, rewardId, crypto.randomUUID()), ["/rewards", "/dashboard"]);
}
