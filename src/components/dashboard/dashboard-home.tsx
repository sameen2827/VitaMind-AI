"use client";

import Link from "next/link";
import {
  Droplets,
  Flame,
  Moon,
  Scale,
  Target,
  TrendingUp,
} from "lucide-react";
import { HealthScoreRing } from "@/components/dashboard/health-score-ring";
import { StatCard } from "@/components/dashboard/stat-card";
import { ChartWrapper } from "@/components/analytics/chart-wrapper";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition, StaggerChildren, StaggerItem } from "@/components/shared/motion";
import { Button } from "@/components/ui/button";

interface DashboardHomeProps {
  userName?: string | null;
  stats: Awaited<ReturnType<typeof import("@/application/queries/read-models").getDashboardStats>>;
}

export function DashboardHome({ stats }: DashboardHomeProps) {
  const waterPct = Math.round((stats.waterToday / stats.waterGoal) * 100);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Your Wellness Hub
          </h2>
          <p className="text-sm text-muted-foreground">
            Track progress, hit goals, and stay motivated
          </p>
        </div>
        <Button asChild>
          <Link href="/coach">Ask AI Coach</Link>
        </Button>
      </div>

      <StaggerChildren className="grid gap-4 lg:grid-cols-3">
        <StaggerItem className="lg:col-span-1">
          <GlassCard className="flex flex-col items-center justify-center p-8" glow gradient>
            <HealthScoreRing score={stats.wellnessScore} />
            <p className="mt-4 max-w-xs text-center text-xs text-muted-foreground">
              {stats.scoreDetails.explanation[0]} Confidence:{" "}
              {Math.round(stats.scoreDetails.confidence * 100)}%. Educational estimate only.
            </p>
          </GlassCard>
        </StaggerItem>

        <StaggerItem className="lg:col-span-2">
          <GlassCard className="p-6" glow>
            <div className="mb-4 flex items-center gap-2">
              <Target className="size-5 text-primary" />
              <h3 className="font-semibold">Today&apos;s Goals</h3>
            </div>
            <div className="space-y-4">
              <GoalBar label="Water intake" value={waterPct} current={`${stats.waterToday}ml`} target={`${stats.waterGoal}ml`} />
              <GoalBar label="Sleep target" value={Math.min((parseFloat(stats.avgSleep) / 8) * 100, 100)} current={`${stats.avgSleep}h avg`} target="8h" />
              <GoalBar label="Calories (plan)" value={stats.caloriesToday > 0 ? 65 : 0} current={`${stats.caloriesToday} kcal`} target="Plan active" />
            </div>
          </GlassCard>
        </StaggerItem>
      </StaggerChildren>

      <StaggerChildren className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <StatCard title="Sleep" value={`${stats.avgSleep}h`} subtitle="7-day average" icon={Moon} accent="violet" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="Weight" value={stats.latestWeight ? `${stats.latestWeight} kg` : "—"} subtitle="Latest log" icon={Scale} accent="cyan" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="Water" value={`${waterPct}%`} subtitle={`${stats.waterToday}ml today`} icon={Droplets} accent="emerald" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="BMI" value={stats.bmi ?? "—"} subtitle={stats.bmiCategory ?? "Calculate now"} icon={TrendingUp} accent="amber" />
        </StaggerItem>
      </StaggerChildren>

      {stats.dailyTip && (
        <GlassCard className="p-6" gradient>
          <div className="flex items-start gap-3">
            <Flame className="mt-0.5 size-5 text-amber-500" />
            <div>
              <p className="text-sm font-semibold text-primary">Daily AI Tip</p>
              <p className="mt-1 text-sm text-muted-foreground">{stats.dailyTip.content}</p>
            </div>
          </div>
        </GlassCard>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartWrapper title="Weight Trend (7 days)" type="line" labels={stats.chartLabels} data={stats.weightChart} color="#06b6d4" />
        <ChartWrapper title="Sleep Hours (7 days)" type="bar" labels={stats.chartLabels} data={stats.sleepChart} color="#8b5cf6" />
      </div>
    </PageTransition>
  );
}

function GoalBar({
  label,
  value,
  current,
  target,
}: {
  label: string;
  value: number;
  current: string;
  target: string;
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground">{current} / {target}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-700"
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
    </div>
  );
}
