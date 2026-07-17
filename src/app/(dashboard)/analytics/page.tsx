import dynamic from "next/dynamic";
import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { getAnalyticsData } from "@/application/queries/read-models";
import { getTimelineEvents } from "@/server/services/insights.service";
import { ProgressTimeline } from "@/components/analytics/progress-timeline";
import { ActivityCalendar } from "@/components/analytics/activity-calendar";
import { GlassCard } from "@/components/shared/glass-card";
import { BarChart3 } from "lucide-react";
import { format } from "date-fns";

const ChartWrapper = dynamic(
  () => import("@/components/analytics/chart-wrapper").then((m) => m.ChartWrapper),
  { loading: () => <div className="h-[200px] animate-pulse rounded-2xl bg-muted" /> },
);

export const metadata = { title: "Analytics" };

const EMPTY_ANALYTICS = {
  weightLogs: [] as Awaited<ReturnType<typeof getAnalyticsData>>["weightLogs"],
  sleepLogs: [] as Awaited<ReturnType<typeof getAnalyticsData>>["sleepLogs"],
  moodLogs: [] as Awaited<ReturnType<typeof getAnalyticsData>>["moodLogs"],
  waterLogs: [] as Awaited<ReturnType<typeof getAnalyticsData>>["waterLogs"],
  scoreSnapshots: [] as Awaited<ReturnType<typeof getAnalyticsData>>["scoreSnapshots"],
};

export default async function AnalyticsPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const [{ weightLogs, sleepLogs, moodLogs, waterLogs, scoreSnapshots }, timeline] = await Promise.all([
    safeDbQuery("analytics", () => getAnalyticsData(userId, 30), EMPTY_ANALYTICS),
    safeDbQuery("timeline", () => getTimelineEvents(userId, 30), []),
  ]);

  const moodScores: Record<string, number> = {
    GREAT: 5, GOOD: 4, NEUTRAL: 3, LOW: 2, VERY_LOW: 1,
  };

  const weightLabels = weightLogs.map((l) => format(l.loggedAt, "MMM d"));
  const weightData = weightLogs.map((l) => l.weightKg);
  const sleepLabels = sleepLogs.map((l) => format(l.loggedAt, "MMM d"));
  const sleepData = sleepLogs.map(
    (l) => (l.wakeTime.getTime() - l.bedTime.getTime()) / 3600000,
  );
  const moodLabels = moodLogs.map((l) => format(l.loggedAt, "MMM d"));
  const moodData = moodLogs.map((l) => moodScores[l.mood]);

  const moodDistribution = Object.entries(
    moodLogs.reduce<Record<string, number>>((acc, l) => {
      acc[l.mood] = (acc[l.mood] ?? 0) + 1;
      return acc;
    }, {}),
  );
  const scoredSnapshots = scoreSnapshots.filter(
    (snapshot): snapshot is typeof snapshot & { score: number } =>
      snapshot.score !== null,
  );
  const latestScore = scoreSnapshots.at(-1) ?? null;
  const scoreAverage = scoredSnapshots.length
    ? Math.round(
        (scoredSnapshots.reduce((sum, snapshot) => sum + snapshot.score, 0) /
          scoredSnapshots.length) *
          10,
      ) / 10
    : null;
  const latestExplanation =
    latestScore && Array.isArray(latestScore.explanation)
      ? latestScore.explanation.find((value): value is string => typeof value === "string")
      : null;

  const calendarMap = new Map<string, Set<string>>();
  const addEvent = (date: Date, type: string) => {
    const key = format(date, "yyyy-MM-dd");
    if (!calendarMap.has(key)) calendarMap.set(key, new Set());
    calendarMap.get(key)!.add(type);
  };
  waterLogs.forEach((l) => addEvent(l.loggedAt, "water"));
  sleepLogs.forEach((l) => addEvent(l.loggedAt, "sleep"));
  moodLogs.forEach((l) => addEvent(l.loggedAt, "mood"));
  weightLogs.forEach((l) => addEvent(l.loggedAt, "weight"));

  const calendarEvents = Array.from(calendarMap.entries()).map(([date, types]) => ({
    date,
    types: Array.from(types),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <BarChart3 className="size-6 text-primary" />
          Health Analytics
        </h2>
        <p className="text-sm text-muted-foreground">30-day trends, mood analytics & timeline</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ActivityCalendar events={calendarEvents} />
        <ProgressTimeline events={timeline} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <GlassCard className="p-5" glow>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Latest Wellness Score
          </p>
          <p className="mt-2 text-3xl font-bold">{latestScore?.score ?? "—"}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {latestScore
              ? `${Math.round(latestScore.confidence * 100)}% confidence · ${latestScore.algorithmVersion}`
              : "No projected score is available yet."}
          </p>
          {latestExplanation && (
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {latestExplanation}
            </p>
          )}
        </GlassCard>
        <GlassCard className="p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            30-Day Score Average
          </p>
          <p className="mt-2 text-3xl font-bold">{scoreAverage ?? "—"}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {scoredSnapshots.length} scored day{scoredSnapshots.length === 1 ? "" : "s"}; missing days excluded.
          </p>
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {scoredSnapshots.length > 0 && (
          <ChartWrapper
            title="Wellness score"
            type="line"
            labels={scoredSnapshots.map((snapshot) => snapshot.localDate.toISOString().slice(5, 10))}
            data={scoredSnapshots.map((snapshot) => snapshot.score)}
            color="#22d3ee"
          />
        )}
        {weightData.length > 0 && (
          <ChartWrapper title="Weight trend" type="line" labels={weightLabels} data={weightData} color="#06b6d4" />
        )}
        {sleepData.length > 0 && (
          <ChartWrapper title="Sleep hours" type="bar" labels={sleepLabels} data={sleepData} color="#8b5cf6" />
        )}
        {moodData.length > 0 && (
          <ChartWrapper title="Mood score" type="line" labels={moodLabels} data={moodData} color="#f59e0b" />
        )}
        {moodDistribution.length > 0 && (
          <ChartWrapper
            title="Mood distribution"
            type="doughnut"
            labels={moodDistribution.map(([m]) => m)}
            data={moodDistribution.map(([, c]) => c)}
            color="#10b981"
          />
        )}
      </div>
    </div>
  );
}
