import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";
import { calculateProfileCompletion } from "@/server/services/goals.service";
import { ProfileSettings } from "@/components/settings/profile-settings";

export const metadata = { title: "Profile Settings" };

export default async function ProfileSettingsPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const [user, profile, preferences] = await Promise.all([
    safeDbQuery("user", () => prisma.user.findUnique({ where: { id: userId } }), null),
    safeDbQuery("profile", () => prisma.profile.findUnique({ where: { userId } }), null),
    safeDbQuery(
      "preferences",
      () => prisma.userPreferences.findUnique({ where: { userId } }),
      null,
    ),
  ]);

  return (
    <ProfileSettings
      data={{
        name: user?.name ?? session?.user?.name ?? null,
        email: user?.email ?? session?.user?.email ?? null,
        heightCm: profile?.heightCm ?? null,
        weightKg: profile?.weightKg ?? null,
        targetWeightKg: profile?.targetWeightKg ?? null,
        gender: profile?.gender ?? null,
        activityLevel: profile?.activityLevel ?? null,
        healthGoals: profile?.healthGoals ?? [],
        bio: profile?.bio ?? null,
        dietaryRestrictions: preferences?.dietaryRestrictions ?? [],
        profileCompletion: calculateProfileCompletion(profile),
      }}
    />
  );
}
