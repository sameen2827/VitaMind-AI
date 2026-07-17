import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { calculateProfileCompletion } from "@/server/services/goals.service";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { getProfileReadModel } from "@/application/queries/read-models";

export const metadata = { title: "Profile Settings" };

export default async function ProfileSettingsPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const account = await safeDbQuery(
    "profile",
    () => getProfileReadModel(userId),
    { user: null, profile: null, preferences: null },
  );
  const { user, profile, preferences } = account;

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
