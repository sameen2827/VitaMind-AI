import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { getGamificationData } from "@/server/services/gamification.service";
import { ChallengesList } from "@/components/gamification/challenges-list";

export const metadata = { title: "Weekly Challenges" };

export default async function ChallengesPage() {
  const session = await auth();
  const data = await safeDbQuery(
    "challenges",
    () => getGamificationData(session!.user!.id),
    {
      streak: { currentStreak: 0, longestStreak: 0 },
      totalXp: 0,
      achievements: [],
      challenges: [],
    },
  );

  return <ChallengesList challenges={data.challenges} />;
}
