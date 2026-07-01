"use server";

import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { revalidatePath } from "next/cache";
import type { MoodLevel } from "@prisma/client";
import { syncGoalsFromTrackers } from "@/server/services/goals.service";
import { checkAndUnlockAchievements } from "@/server/services/gamification.service";
import { isDbConnectionError } from "@/lib/db/connection";

function dbErrorState(): ActionState {
  return {
    error:
      "Cannot save — database is offline. Wake your Neon project at console.neon.tech, then try again.",
  };
}

async function afterTrackerLog(userId: string) {
  await syncGoalsFromTrackers(userId);
  await checkAndUnlockAchievements(userId);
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
    notes: formData.get("notes"),
  });
  if (!parsed.success) return { error: "Invalid sleep data." };

  try {
    await prisma.sleepLog.create({
      data: {
        userId: session.user.id,
        bedTime: new Date(parsed.data.bedTime),
        wakeTime: new Date(parsed.data.wakeTime),
        quality: parsed.data.quality,
        notes: parsed.data.notes,
      },
    });
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/trackers/sleep");
  await afterTrackerLog(session.user.id);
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
    await prisma.weightLog.create({
      data: {
        userId: session.user.id,
        weightKg: parsed.data.weightKg,
        bodyFatPct: parsed.data.bodyFatPct,
      },
    });
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/trackers/weight");
  await afterTrackerLog(session.user.id);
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
    journal: formData.get("journal"),
  });
  if (!parsed.success) return { error: "Invalid mood data." };

  try {
    await prisma.moodLog.create({
      data: {
        userId: session.user.id,
        mood: parsed.data.mood as MoodLevel,
        energy: parsed.data.energy,
        stress: parsed.data.stress,
        journal: parsed.data.journal,
      },
    });
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/trackers/mood");
  await afterTrackerLog(session.user.id);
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
    await prisma.waterLog.create({
      data: { userId: session.user.id, amountMl: parsed.data.amountMl },
    });
  } catch (error) {
    if (isDbConnectionError(error)) return dbErrorState();
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/calculators/water");
  await afterTrackerLog(session.user.id);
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
    await prisma.bmiRecord.create({
      data: {
        userId: session.user.id,
        weightKg: parsed.data.weightKg,
        heightCm: parsed.data.heightCm,
        bmi: Math.round(bmi * 10) / 10,
        category,
      },
    });

    await prisma.profile.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        heightCm: parsed.data.heightCm,
        onboardingDone: true,
      },
      update: { heightCm: parsed.data.heightCm },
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
  const multipliers: Record<string, number> = {
    sedentary: 30,
    light: 33,
    moderate: 35,
    active: 38,
    very_active: 40,
  };
  return Math.round(weightKg * (multipliers[activityLevel] ?? 33));
}
