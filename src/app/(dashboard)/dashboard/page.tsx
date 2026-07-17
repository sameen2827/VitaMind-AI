import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import {
  getDashboardStats,
  getDashboardSupplement,
  getGamificationData,
} from "@/application/queries/read-models";
import { getDailyGoals, calculateProfileCompletion } from "@/server/services/goals.service";
import { getDailyQuote, getHealthInsights } from "@/server/services/insights.service";
import { getDailyBrief } from "@/server/services/coach-generation.service";
import { PremiumDashboard } from "@/components/dashboard/premium-dashboard";
import type { DailyBriefContent } from "@/domain/coach-generation";
import { getWellnessExpansion } from "@/application/wellness-expansion";
import { wellnessFeatureFlags } from "@/lib/feature-flags";
import { AdvancedWellnessSections } from "@/components/dashboard/advanced-wellness-sections";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const [stats, gamification, dailyGoals, dailyQuote, insights, supplement, dailyBrief, expansion] =
    await Promise.all([
      safeDbQuery(
        "dashboard-stats",
        () => getDashboardStats(userId),
        {
          wellnessScore: null,
          scoreDetails: {
            source: "compatibility",
            algorithmVersion: "wellness-v1",
            localDate: new Date().toISOString().slice(0, 10),
            score: null,
            confidence: 0,
            dimensions: {
              physical: null,
              mental: null,
              nutrition: null,
              hydration: null,
              sleep: null,
              activity: null,
              consistency: null,
            },
            missingData: {
              missingSignals: [
                "physical",
                "mental",
                "nutrition",
                "hydration",
                "sleep",
                "activity",
                "consistency",
              ],
            },
            explanation: ["No score data is currently available."],
          },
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
      safeDbQuery("dashboard-supplement", () => getDashboardSupplement(userId), {
        profile: null,
        dailyTip: null,
        quote: null,
        insights: [],
      }),
      safeDbQuery("daily-coach-brief", () => getDailyBrief(userId), null),
      getWellnessExpansion(userId).catch(() => null),
    ]);

  return (
    <>
      <PremiumDashboard
      stats={{ ...stats, dailyTip: supplement.dailyTip }}
      gamification={gamification}
      dailyGoals={dailyGoals}
      dailyQuote={dailyQuote}
      profileCompletion={calculateProfileCompletion(
        supplement.profile as Parameters<typeof calculateProfileCompletion>[0],
      )}
      insights={insights}
      userName={session?.user?.name}
      dailyBrief={
        dailyBrief
          ? {
              id: dailyBrief.id,
              status: dailyBrief.status,
              content: dailyBrief.content as unknown as DailyBriefContent | null,
              fallbackUsed: dailyBrief.fallbackUsed,
              localDate: dailyBrief.localDate.toISOString(),
              lastError: dailyBrief.lastError,
            }
          : null
      }
      />
      {expansion && (
        <AdvancedWellnessSections
          flags={wellnessFeatureFlags()}
          habits={expansion.habits}
          goals={expansion.goals}
          rollups={expansion.rollups}
          prediction={expansion.predictions[0] ?? null}
        />
      )}
    </>
  );
}
