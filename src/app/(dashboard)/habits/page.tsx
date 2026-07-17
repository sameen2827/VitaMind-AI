import { auth } from "@/lib/auth/config";
import { getWellnessExpansion } from "@/application/wellness-expansion";
import { HabitForm } from "@/components/wellness-expansion/wellness-forms";
import { CompleteHabitButton } from "@/components/wellness-expansion/command-buttons";
import { GlassCard } from "@/components/shared/glass-card";

export const metadata = { title: "Habits" };

export default async function HabitsPage() {
  const session = await auth();
  const data = await getWellnessExpansion(session!.user!.id).catch(() => null);
  const timezone = data?.habits[0]?.timezone ?? "UTC";
  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header><h1 className="text-3xl font-bold">Habits</h1><p className="text-muted-foreground">Flexible daily and weekly routines with schedule-aware streaks.</p></header>
      <GlassCard className="p-6"><h2 className="mb-4 text-lg font-semibold">Create a habit</h2><HabitForm timezone={timezone} /></GlassCard>
      <section className="grid gap-4 md:grid-cols-2" aria-label="Active habits">
        {data?.habits.map((habit) => (
          <GlassCard key={habit.id} className="p-5">
            <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{habit.name}</h2><p className="text-sm text-muted-foreground">{habit.kind.toLowerCase()} · {habit.stats.percentage}% over 90 days</p></div><span className="text-sm font-medium">{habit.stats.currentStreak} streak</span></div>
            <div className="my-4 h-2 rounded bg-muted"><div className="h-2 rounded bg-primary" style={{ width: `${habit.stats.percentage}%` }} /></div>
            <p className="mb-4 text-xs text-muted-foreground">{habit.stats.completed} of {habit.stats.scheduled} scheduled days completed. Longest streak: {habit.stats.longestStreak}.</p>
            <CompleteHabitButton habitId={habit.id} />
          </GlassCard>
        ))}
        {!data?.habits.length && <p className="text-muted-foreground">No habits yet.</p>}
      </section>
    </main>
  );
}
