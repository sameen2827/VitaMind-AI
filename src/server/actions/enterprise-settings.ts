"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export type EnterpriseSettingsState = { success?: boolean; error?: string };

const schema = z.object({
  locale: z.enum(["en", "ur"]),
  healthDataRetentionDays: z.coerce.number().int().min(30).max(3650),
});

export async function updateEnterpriseSettings(
  _previous: EnterpriseSettingsState,
  formData: FormData,
): Promise<EnterpriseSettingsState> {
  const session = await requireAuth();
  const parsed = schema.safeParse({
    locale: formData.get("locale"),
    healthDataRetentionDays: formData.get("healthDataRetentionDays"),
  });
  if (!parsed.success) return { error: "Choose a supported language and retention period." };
  await prisma.userPreferences.upsert({
    where: { userId: session.user.id },
    update: parsed.data,
    create: { userId: session.user.id, ...parsed.data },
  });
  revalidatePath("/settings/enterprise");
  return { success: true };
}
