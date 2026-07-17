"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Droplets,
  Flame,
  Moon,
  Scale,
  TrendingUp,
  Trophy,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { format } from "date-fns";
import { HealthScoreRing } from "@/components/dashboard/health-score-ring";
import { StatCard } from "@/components/dashboard/stat-card";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { EmptyChartState } from "@/components/dashboard/empty-chart-state";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition, StaggerChildren, StaggerItem } from "@/components/shared/motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ProfileCompletion } from "@/components/dashboard/profile-completion";
import { DailyGoalsCard } from "@/components/gamification/daily-goals-card";
import { StreakBadge } from "@/components/gamification/streak-badge";
import {
  DailyBriefCard,
  type DailyBriefView,
} from "@/components/coach/daily-brief-card";

const ChartWrapper = dynamic(
  () => import("@/components/analytics/chart-wrapper").then((m) => m.ChartWrapper),
  { ssr: false, loading: () => <div className="h-[220px] animate-pulse rounded-2xl bg-muted/60" /> },
);

interface PremiumDashboardProps {
  userName?: string | null;
  stats: Awaited<ReturnType<typeof import("@/application/queries/read-models").getDashboardStats>> & {
    dailyTip?: { content: string; category: string } | null;
  };
  gamification: Awaited<ReturnType<typeof import("@/server/services/gamification.service").getGamificationData>>;
  dailyGoals: Awaited<ReturnType<typeof import("@/server/services/goals.service").getDailyGoals>>;
  dailyQuote: { quote: string; author: string | null };
  profileCompletion: number;
  insights: Array<{ id: string; title: string; content: string; category: string }>;
  dailyBrief: DailyBriefView | null;
}

function hasChartData(data: number[]) {
  return data.some((v) => v > 0);
}

export function PremiumDashboard({
  stats,
  gamification,
  dailyGoals,
  dailyQuote,
  profileCompletion,
  insights,
  userName,
  dailyBrief,
}: PremiumDashboardProps) {
  const waterPct = Math.round((stats.waterToday / stats.waterGoal) * 100);
  const firstName = userName?.split(" ")[0] ?? "there";
  const goalsDone = dailyGoals.filter((g) => g.completed).length;
  const recentAchievements = gamification.achievements.filter((a) => a.unlocked).slice(-3).reverse();

  return (
    <PageTransition className="mx-auto max-w-7xl space-y-8 pb-4">
      {/* Hero welcome */}
      <section className="relative overflow-hidden rounded-3xl border border-border/50 bg-gradient-to-br from-primary/10 via-card to-accent/5 p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {format(new Date(), "EEEE, MMMM d")}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Good to see you, {firstName}
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              {goalsDone}/{dailyGoals.length} daily goals complete · {gamification.totalXp} XP earned
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StreakBadge
              current={gamification.streak.currentStreak}
              longest={gamification.streak.longestStreak}
            />
            <Button asChild className="rounded-xl shadow-lg shadow-primary/20">
              <Link href="/coach">
                <Sparkles className="size-4" />
                Ask AI Coach
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {profileCompletion < 100 && <ProfileCompletion percent={profileCompletion} />}

      <DailyBriefCard initialBrief={dailyBrief} />

      {/* Quick actions */}
      <section>
        <h3 className="section-title mb-4">Quick Actions</h3>
        <QuickActions />
      </section>

      {/* Score + Goals */}
      <StaggerChildren className="grid gap-6 lg:grid-cols-5">
        <StaggerItem className="lg:col-span-2">
          <GlassCard className="flex h-full flex-col items-center justify-center p-8" glow>
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Wellness Score
            </p>
            <HealthScoreRing score={stats.wellnessScore} />
            <p className="mt-4 text-center text-xs font-medium text-foreground">
              {Math.round(stats.scoreDetails.confidence * 100)}% confidence
              {" · "}
              {stats.scoreDetails.source === "snapshot" ? "Daily snapshot" : "Compatibility view"}
            </p>
            <p className="mt-2 text-center text-xs leading-relaxed text-muted-foreground">
              {stats.scoreDetails.explanation[0]}
            </p>
            <div className="mt-5 grid w-full grid-cols-2 gap-2">
              {Object.entries(stats.scoreDetails.dimensions).map(([name, value]) => (
                <div key={name} className="rounded-lg bg-muted/50 px-3 py-2 text-xs">
                  <span className="capitalize text-muted-foreground">{name}</span>
                  <span className="float-right font-semibold">{value === null ? "—" : Math.round(value)}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-center text-[11px] text-muted-foreground">
              Educational estimate only · {stats.scoreDetails.algorithmVersion}
            </p>
          </GlassCard>
        </StaggerItem>
        <StaggerItem className="lg:col-span-3">
          <DailyGoalsCard goals={dailyGoals} />
        </StaggerItem>
      </StaggerChildren>

      {/* Stats row */}
      <StaggerChildren className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <StatCard title="Sleep" value={`${stats.avgSleep}h`} subtitle="7-day average" icon={Moon} accent="violet" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="Weight" value={stats.latestWeight ? `${stats.latestWeight} kg` : "—"} subtitle="Latest entry" icon={Scale} accent="cyan" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="Hydration" value={`${waterPct}%`} subtitle={`${stats.waterToday} / ${stats.waterGoal} ml`} icon={Droplets} accent="emerald" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="BMI" value={stats.bmi ?? "—"} subtitle={stats.bmiCategory ?? "Not calculated"} icon={TrendingUp} accent="amber" />
        </StaggerItem>
      </StaggerChildren>

      {/* Quote + Tip row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="p-6" gradient>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Daily Motivation</p>
          <p className="mt-3 text-base leading-relaxed">&ldquo;{dailyQuote.quote}&rdquo;</p>
          {dailyQuote.author && (
            <p className="mt-3 text-sm text-muted-foreground">— {dailyQuote.author}</p>
          )}
        </GlassCard>

        <GlassCard className="p-6" glow>
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15">
              <Flame className="size-5 text-amber-500" />
            </div>
            <div>
              <p className="font-semibold">Wellness Tip</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {stats.dailyTip?.content ??
                  "Visit the Tips page for your personalized AI wellness guidance."}
              </p>
              <Link href="/tips" className="mt-3 inline-flex items-center text-xs font-medium text-primary hover:underline">
                View all tips <ChevronRight className="size-3" />
              </Link>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Insights */}
      {insights.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="section-title">Health Insights</h3>
            <Link href="/analytics" className="flex items-center text-sm font-medium text-primary hover:underline">
              Full analytics <ChevronRight className="size-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {insights.map((insight) => (
              <GlassCard key={insight.id} className="p-5" glow>
                <Badge variant="outline" className="mb-3 capitalize text-[10px]">
                  {insight.category}
                </Badge>
                <p className="font-semibold">{insight.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {insight.content}
                </p>
              </GlassCard>
            ))}
          </div>
        </section>
      )}

      {/* Achievements strip */}
      {recentAchievements.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Recent:</span>
          {recentAchievements.map((a) => (
            <Badge key={a.id} variant="secondary" className="gap-1.5 px-3 py-1">
              <span>{a.icon}</span> {a.title}
            </Badge>
          ))}
          <Button variant="ghost" size="sm" asChild className="h-7 text-xs">
            <Link href="/achievements">
              <Trophy className="size-3" /> All achievements
            </Link>
          </Button>
        </div>
      )}

      {/* Stress & wellness shortcuts */}
      <section>
        <h3 className="section-title mb-4">Stress & Wellness</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <GlassCard className="p-5" glow>
            <p className="font-semibold">AI Coach</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Ask how to manage stress, sleep better, or build healthy habits.
            </p>
            <Button variant="link" className="mt-2 h-auto p-0" asChild>
              <Link href="/coach">Talk to coach <ChevronRight className="size-3" /></Link>
            </Button>
          </GlassCard>
          <GlassCard className="p-5" glow>
            <p className="font-semibold">Emotion Detection</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Describe how you feel — AI detects emotions and suggests relief steps.
            </p>
            <Button variant="link" className="mt-2 h-auto p-0" asChild>
              <Link href="/wellness/emotion-detector">Check emotions with AI</Link>
            </Button>
          </GlassCard>
          <GlassCard className="p-5" glow>
            <p className="font-semibold">Stress Relief Guide</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Read tips on stress relief, mindfulness, and recovery.
            </p>
            <Button variant="link" className="mt-2 h-auto p-0" asChild>
              <Link href="/wellness/stress-relief">Stress relief guide <ChevronRight className="size-3" /></Link>
            </Button>
          </GlassCard>
        </div>
      </section>

      {/* Charts */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="section-title">7-Day Trends</h3>
          <Link href="/calculators/water" className="text-sm font-medium text-primary hover:underline">
            Log water
          </Link>
        </div>
        <div className="mb-4 rounded-2xl border border-border/50 bg-card/50 px-4 py-3 text-sm text-muted-foreground">
          Weekly water intake: <span className="font-semibold text-foreground">{stats.waterWeekTotal.toLocaleString()} ml</span>
          {" · "}
          Today: {stats.waterToday} / {stats.waterGoal} ml
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {hasChartData(stats.waterChart) ? (
            <ChartWrapper title="Water intake (ml)" type="bar" labels={stats.chartLabels} data={stats.waterChart} color="#10b981" />
          ) : (
            <EmptyChartState title="No water logged this week" actionHref="/calculators/water" actionLabel="Log water" />
          )}
          {hasChartData(stats.weightChart) ? (
            <ChartWrapper title="Weight" type="line" labels={stats.chartLabels} data={stats.weightChart} color="#06b6d4" />
          ) : (
            <EmptyChartState title="No weight data yet" actionHref="/trackers/weight" actionLabel="Log weight" />
          )}
          {hasChartData(stats.sleepChart) ? (
            <ChartWrapper title="Sleep hours" type="bar" labels={stats.chartLabels} data={stats.sleepChart} color="#8b5cf6" />
          ) : (
            <EmptyChartState title="No sleep data yet" actionHref="/trackers/sleep" actionLabel="Log sleep" />
          )}
        </div>
      </section>
    </PageTransition>
  );
}
