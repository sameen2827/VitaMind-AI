"use server";

import { z } from "zod";
import { requireAuth } from "@/lib/auth/session";
import { revalidatePath } from "next/cache";
import { isDbConnectionError } from "@/lib/db/connection";
import {
  calculateWaterGoal,
  trackerCommands,
} from "@/application/use-cases/tracker-commands";

function dbErrorState(): ActionState {
  return {
    error:
      "Cannot save — database is offline. Wake your Neon project at console.neon.tech, then try again.",
  };
}

export type ActionState = { error?: string; success?: boolean };

const sleepSchema = z.object({
  bedTime: z.string(),
  wakeTime: z.string(),
  quality: z.coerce.number().min(1).max(5),
  notes: z.string().optional(),
});

export async function logSleepAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAuth();
  const parsed = sleepSchema.safeParse({
    bedTime: formData.get("bedTime"),
    wakeTime: formData.get("wakeTime"),
    quality: formData.get("quality"),
    notes: formData.get("notes") || undefined,
  });
  if (!parsed.success) return { error: "Invalid sleep data." };

  try {
    await trackerCommands.logSleep(session.user.id, {
      bedTime: new Date(parsed.data.bedTime),
      wakeTime: new Date(parsed.data.wakeTime),
      quality: parsed.data.quality,
      notes: parsed.data.notes,
    });
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/trackers/sleep");
  return { success: true };
}

const weightSchema = z.object({
  weightKg: z.coerce.number().min(20).max(500),
  bodyFatPct: z.coerce.number().min(0).max(100).optional(),
});

export async function logWeightAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAuth();
  const parsed = weightSchema.safeParse({
    weightKg: formData.get("weightKg"),
    bodyFatPct: formData.get("bodyFatPct") || undefined,
  });
  if (!parsed.success) return { error: "Invalid weight data." };

  try {
    await trackerCommands.logWeight(session.user.id, {
      weightKg: parsed.data.weightKg,
      bodyFatPct: parsed.data.bodyFatPct,
    });
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/trackers/weight");
  return { success: true };
}

const moodSchema = z.object({
  mood: z.enum(["GREAT", "GOOD", "NEUTRAL", "LOW", "VERY_LOW"]),
  energy: z.coerce.number().min(1).max(5),
  stress: z.coerce.number().min(1).max(5),
  journal: z.string().optional(),
});

export async function logMoodAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAuth();
  const parsed = moodSchema.safeParse({
    mood: formData.get("mood"),
    energy: formData.get("energy"),
    stress: formData.get("stress"),
    journal: formData.get("journal") || undefined,
  });
  if (!parsed.success) return { error: "Invalid mood data." };

  try {
    await trackerCommands.logMood(session.user.id, {
      mood: parsed.data.mood,
      energy: parsed.data.energy,
      stress: parsed.data.stress,
      journal: parsed.data.journal,
    });
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/trackers/mood");
  return { success: true };
}

const waterSchema = z.object({
  amountMl: z.coerce.number().min(50).max(5000),
});

export async function logWaterAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireAuth();
  const parsed = waterSchema.safeParse({ amountMl: formData.get("amountMl") });
  if (!parsed.success) return { error: "Invalid water amount." };

  try {
    await trackerCommands.logWater(session.user.id, parsed.data.amountMl);
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/calculators/water");
  return { success: true };
}

const bmiSchema = z.object({
  weightKg: z.coerce.number().min(20).max(500),
  heightCm: z.coerce.number().min(50).max(300),
});

export async function calculateBmiAction(
  _prev: ActionState & { bmi?: number; category?: string },
  formData: FormData,
): Promise<ActionState & { bmi?: number; category?: string }> {
  const session = await requireAuth();
  const parsed = bmiSchema.safeParse({
    weightKg: formData.get("weightKg"),
    heightCm: formData.get("heightCm"),
  });
  if (!parsed.success) return { error: "Invalid BMI inputs." };

  const heightM = parsed.data.heightCm / 100;
  const bmi = parsed.data.weightKg / (heightM * heightM);
  const category = getBmiCategory(bmi);

  try {
    await trackerCommands.recordBmi(session.user.id, {
      weightKg: parsed.data.weightKg,
      heightCm: parsed.data.heightCm,
      bmi: Math.round(bmi * 10) / 10,
      category,
    });
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/calculators/bmi");
  return { success: true, bmi: Math.round(bmi * 10) / 10, category };
}

function getBmiCategory(bmi: number): string {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Overweight";
  return "Obese";
}

export async function calculateWaterGoalAction(
  weightKg: number,
  activityLevel: string,
): Promise<number> {
  return calculateWaterGoal(weightKg, activityLevel);
}
