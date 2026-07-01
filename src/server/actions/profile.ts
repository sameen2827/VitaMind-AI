"use server";

import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { revalidatePath } from "next/cache";
import { unlockAchievement } from "@/server/services/gamification.service";

const profileSchema = z.object({
  name: z.string().min(2).optional(),
  heightCm: z.coerce.number().min(50).max(300).optional(),
  weightKg: z.coerce.number().min(20).max(500).optional(),
  targetWeightKg: z.coerce.number().min(20).max(500).optional(),
  gender: z.string().optional(),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]).optional(),
  healthGoals: z.array(z.string()).optional(),
  bio: z.string().max(500).optional(),
  dietaryRestrictions: z.array(z.string()).optional(),
});

export type ProfileActionState = { error?: string; success?: boolean };

export async function updateProfileAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const session = await requireAuth();
  const goals = formData.getAll("healthGoals") as string[];
  const restrictions = formData.getAll("dietaryRestrictions") as string[];

  const parsed = profileSchema.safeParse({
    name: formData.get("name") || undefined,
    heightCm: formData.get("heightCm") || undefined,
    weightKg: formData.get("weightKg") || undefined,
    targetWeightKg: formData.get("targetWeightKg") || undefined,
    gender: formData.get("gender") || undefined,
    activityLevel: formData.get("activityLevel") || undefined,
    healthGoals: goals.length ? goals : undefined,
    bio: formData.get("bio") || undefined,
    dietaryRestrictions: restrictions,
  });

  if (!parsed.success) {
    return { error: "Please check your inputs." };
  }

  if (parsed.data.name) {
    await prisma.user.update({
      where: { id: session.user.id },
      data: { name: parsed.data.name },
    });
  }

  await prisma.profile.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      ...parsed.data,
      healthGoals: parsed.data.healthGoals ?? [],
      onboardingDone: true,
    },
    update: {
      heightCm: parsed.data.heightCm,
      weightKg: parsed.data.weightKg,
      targetWeightKg: parsed.data.targetWeightKg,
      gender: parsed.data.gender,
      activityLevel: parsed.data.activityLevel,
      healthGoals: parsed.data.healthGoals,
      bio: parsed.data.bio,
    },
  });

  if (parsed.data.dietaryRestrictions) {
    await prisma.userPreferences.update({
      where: { userId: session.user.id },
      data: { dietaryRestrictions: parsed.data.dietaryRestrictions },
    });
  }

  revalidatePath("/settings/profile");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function saveJournalAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const session = await requireAuth();
  const content = formData.get("content") as string;
  const mood = formData.get("mood") as string | null;

  if (!content?.trim()) return { error: "Journal entry cannot be empty." };

  await prisma.wellnessJournal.create({
    data: {
      userId: session.user.id,
      content: content.trim(),
      mood: mood as "GREAT" | "GOOD" | "NEUTRAL" | "LOW" | "VERY_LOW" | undefined,
      tags: ["mental-wellness"],
    },
  });

  await unlockAchievement(session.user.id, "journal-starter");
  revalidatePath("/wellness/journal");
  revalidatePath("/dashboard");
  return { success: true };
}
