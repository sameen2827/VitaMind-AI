import Link from "next/link";
import { ActivityHeatmap } from "@/components/wellness-expansion/activity-heatmap";
import { GlassCard } from "@/components/shared/glass-card";
import type { WellnessFeatureFlags } from "@/lib/feature-flags";

type Props = {
  flags: WellnessFeatureFlags;
  habits: Array<{ id: string; name: string; stats: { percentage: number; currentStreak: number } }>;
  goals: Array<{ id: string; title: string; unit: string; summary: { percentage: number; remaining: number } }>;
  rollups: Array<{ localDate: Date; activityCount: number; completedCount: number; scheduledCount: number; completionPct: number }>;
  prediction: { confidence: number; disclaimer: string } | null;
};

export function AdvancedWellnessSections({ flags, habits, goals, rollups, prediction }: Props) {
  if (!flags.advancedDashboard) return null;
  return (
    <section className="mx-auto mt-8 max-w-7xl space-y-6" aria-labelledby="advanced-wellness-title">
      <div className="flex items-center justify-between"><h2 id="advanced-wellness-title" className="text-xl font-semibold">Wellness progress</h2><Link className="text-sm text-primary hover:underline" href="/timeline">View timeline</Link></div>
      <div className="grid gap-4 lg:grid-cols-3">
        {flags.habits && <GlassCard className="p-5"><h3 className="font-semibold">Habits</h3><p className="mt-2 text-sm text-muted-foreground">{habits.length ? `${habits[0].name}: ${habits[0].stats.percentage}% · ${habits[0].stats.currentStreak} streak` : "Create your first configurable habit."}</p><Link href="/habits" className="mt-3 inline-block text-sm text-primary">Manage habits</Link></GlassCard>}
        {flags.longTermGoals && <GlassCard className="p-5"><h3 className="font-semibold">Long-term goals</h3><p className="mt-2 text-sm text-muted-foreground">{goals.length ? `${goals[0].title}: ${goals[0].summary.remaining} ${goals[0].unit} remaining` : "Set a measurable long-term target."}</p><Link href="/goals" className="mt-3 inline-block text-sm text-primary">Manage goals</Link></GlassCard>}
        {flags.predictions && <GlassCard className="p-5"><h3 className="font-semibold">Trend insight</h3><p className="mt-2 text-sm text-muted-foreground">{prediction ? `${Math.round(prediction.confidence * 100)}% confidence. ${prediction.disclaimer}` : "More data is needed for a responsible trend estimate."}</p><Link href="/insights" className="mt-3 inline-block text-sm text-primary">View insights</Link></GlassCard>}
      </div>
      {flags.wellnessHeatmaps && <GlassCard className="p-6"><h3 className="mb-4 font-semibold">Weekly activity</h3><ActivityHeatmap rollups={rollups} period="week" /></GlassCard>}
    </section>
  );
}
