"use server";

import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { revalidatePath } from "next/cache";
import { isDbConnectionError } from "@/lib/db/connection";

const onboardingSchema = z.object({
  heightCm: z.coerce.number().min(50).max(300),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  healthGoals: z.array(z.string()).min(1, "Select at least one health goal"),
  dietaryRestrictions: z.array(z.string()).optional(),
});

export type OnboardingState = { error?: string; success?: boolean };

async function markOnboardingComplete(
  userId: string,
  data: {
    heightCm?: number;
    activityLevel: string;
    healthGoals: string[];
    dietaryRestrictions?: string[];
  },
) {
  await prisma.profile.upsert({
    where: { userId },
    create: {
      userId,
      heightCm: data.heightCm,
      activityLevel: data.activityLevel,
      healthGoals: data.healthGoals,
      onboardingDone: true,
    },
    update: {
      heightCm: data.heightCm,
      activityLevel: data.activityLevel,
      healthGoals: data.healthGoals,
      onboardingDone: true,
    },
  });

  await prisma.userPreferences.upsert({
    where: { userId },
    create: {
      userId,
      dietaryRestrictions: data.dietaryRestrictions ?? [],
    },
    update: {
      dietaryRestrictions: data.dietaryRestrictions ?? [],
    },
  });
}

export async function completeOnboardingAction(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  try {
    const session = await requireAuth();
    const goals = formData.getAll("healthGoals") as string[];

    const parsed = onboardingSchema.safeParse({
      heightCm: formData.get("heightCm"),
      activityLevel: formData.get("activityLevel"),
      healthGoals: goals,
      dietaryRestrictions: formData.getAll("dietaryRestrictions"),
    });

    if (!parsed.success) {
      const message =
        parsed.error.flatten().fieldErrors.healthGoals?.[0] ??
        "Please fill in height, activity level, and at least one health goal.";
      return { error: message };
    }

    await markOnboardingComplete(session.user.id, parsed.data);

    revalidatePath("/dashboard");
    revalidatePath("/onboarding");
    return { success: true };
  } catch (err) {
    console.error("[onboarding]", err);
    if (isDbConnectionError(err)) {
      return {
        error:
          "Cannot reach the database. Wake your Neon project at console.neon.tech, then try again.",
      };
    }
    return {
      error: "Could not save your profile. Please check your connection and try again.",
    };
  }
}

export async function skipOnboardingAction(): Promise<OnboardingState> {
  try {
    const session = await requireAuth();

    await markOnboardingComplete(session.user.id, {
      activityLevel: "moderate",
      healthGoals: ["Stay active", "Eat healthier"],
    });

    revalidatePath("/dashboard");
    revalidatePath("/onboarding");
    return { success: true };
  } catch (err) {
    console.error("[onboarding/skip]", err);
    return { error: "Could not continue. Please try again." };
  }
}
