import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { getGamificationData } from "@/server/services/gamification.service";
import { AchievementsGrid } from "@/components/gamification/achievements-grid";

export const metadata = { title: "Achievements" };

export default async function AchievementsPage() {
  const session = await auth();
  const data = await safeDbQuery(
    "achievements",
    () => getGamificationData(session!.user!.id),
    {
      streak: { currentStreak: 0, longestStreak: 0 },
      totalXp: 0,
      achievements: [],
      challenges: [],
    },
  );

  return (
    <AchievementsGrid
      achievements={data.achievements}
      totalXp={data.totalXp}
    />
  );
}
