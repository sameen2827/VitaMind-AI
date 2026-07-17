import { auth } from "@/lib/auth/config";
import { getWellnessExpansion } from "@/application/wellness-expansion";
import { GoalForm, GoalProgressForm } from "@/components/wellness-expansion/wellness-forms";
import { GlassCard } from "@/components/shared/glass-card";

export const metadata = { title: "Long-term Goals" };

export default async function GoalsPage() {
  const session = await auth();
  const data = await getWellnessExpansion(session!.user!.id).catch(() => null);
  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header><h1 className="text-3xl font-bold">Long-term goals</h1><p className="text-muted-foreground">Measurable targets, milestones, remaining distance, and trend estimates.</p></header>
      <GlassCard className="p-6"><h2 className="mb-4 text-lg font-semibold">Create a goal</h2><GoalForm /></GlassCard>
      <section className="grid gap-4 md:grid-cols-2">
        {data?.goals.map((goal) => {
          return <GlassCard key={goal.id} className="p-5">
            <h2 className="font-semibold">{goal.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{goal.summary.current} {goal.unit} · {goal.summary.remaining} {goal.unit} remaining</p>
            <div className="my-4 h-2 rounded bg-muted"><div className="h-2 rounded bg-primary" style={{ width: `${goal.summary.percentage}%` }} /></div>
            <p className="mb-4 text-xs text-muted-foreground">Estimated completion: {goal.summary.estimatedCompletion?.toLocaleDateString() ?? "Not enough directional progress yet"}.</p>
            <GoalProgressForm goalId={goal.id} unit={goal.unit} />
          </GlassCard>;
        })}
      </section>
    </main>
  );
}
