import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { getDashboardStats } from "@/server/services/analytics.service";
import { getGamificationData } from "@/server/services/gamification.service";
import { getDailyGoals, calculateProfileCompletion } from "@/server/services/goals.service";
import { getDailyQuote, getHealthInsights } from "@/server/services/insights.service";
import { prisma } from "@/lib/db/prisma";
import { PremiumDashboard } from "@/components/dashboard/premium-dashboard";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const [stats, gamification, dailyGoals, dailyQuote, insights, profile, dailyTip] =
    await Promise.all([
      safeDbQuery(
        "dashboard-stats",
        () => getDashboardStats(userId),
        {
          wellnessScore: 50,
          avgSleep: "0.0",
          latestWeight: null,
          bmi: null,
          bmiCategory: null,
          waterToday: 0,
          waterGoal: 2500,
          waterWeekTotal: 0,
          caloriesToday: 0,
          dailyTip: null,
          chartLabels: [],
          weightChart: [],
          sleepChart: [],
          waterChart: [],
          profile: null,
        } as unknown as Awaited<ReturnType<typeof getDashboardStats>>,
      ),
      safeDbQuery("gamification", () => getGamificationData(userId), {
        streak: { currentStreak: 0, longestStreak: 0 },
        totalXp: 0,
        achievements: [],
        challenges: [],
      }),
      safeDbQuery("daily-goals", () => getDailyGoals(userId), []),
      safeDbQuery("daily-quote", () => getDailyQuote(userId), {
        id: "fallback",
        userId,
        quote: "Small steps today build a healthier tomorrow.",
        author: "VitaMind",
        date: new Date(),
        createdAt: new Date(),
      }),
      safeDbQuery("insights", () => getHealthInsights(userId), []),
      safeDbQuery("profile", () => prisma.profile.findUnique({ where: { userId } }), null),
      safeDbQuery(
        "daily-tip",
        () =>
          prisma.dailyTip.findFirst({
            where: { userId },
            orderBy: { generatedAt: "desc" },
          }),
        null,
      ),
    ]);

  return (
    <PremiumDashboard
      stats={{ ...stats, dailyTip }}
      gamification={gamification}
      dailyGoals={dailyGoals}
      dailyQuote={dailyQuote}
      profileCompletion={calculateProfileCompletion(profile)}
      insights={insights}
      userName={session?.user?.name}
    />
  );
}
