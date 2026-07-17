import { auth } from "@/lib/auth/config";
import { getWellnessExpansion } from "@/application/wellness-expansion";
import { GeneratePredictionButton } from "@/components/wellness-expansion/command-buttons";
import { ActivityHeatmap } from "@/components/wellness-expansion/activity-heatmap";
import { GlassCard } from "@/components/shared/glass-card";

export const metadata = { title: "Wellness Insights" };

export default async function InsightsPage() {
  const session = await auth();
  const data = await getWellnessExpansion(session!.user!.id).catch(() => null);
  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header><h1 className="text-3xl font-bold">Insights & activity</h1><p className="text-muted-foreground">Non-diagnostic trends are generated only when sufficient source data exists.</p></header>
      <GlassCard className="p-6"><h2 className="mb-4 text-lg font-semibold">Monthly activity heatmap</h2><ActivityHeatmap rollups={data?.rollups ?? []} period="month" /></GlassCard>
      <section className="space-y-3"><div className="flex items-center justify-between gap-4"><h2 className="text-xl font-semibold">Predictions</h2><GeneratePredictionButton /></div>
        {data?.predictions.map((prediction) => <GlassCard key={prediction.id} className="p-5"><h3 className="font-semibold">{prediction.kind.replaceAll("_", " ")}</h3><p className="text-sm text-muted-foreground">Confidence {Math.round(prediction.confidence * 100)}% · {prediction.algorithmVersion} · expires {prediction.expiresAt.toLocaleString()}</p><pre className="mt-3 overflow-auto whitespace-pre-wrap text-sm">{JSON.stringify(prediction.prediction, null, 2)}</pre><p className="mt-3 text-xs text-muted-foreground">{prediction.disclaimer}</p></GlassCard>)}
        {!data?.predictions.length && <p className="text-sm text-muted-foreground">No current prediction. At least seven observations spanning six days are required.</p>}
      </section>
    </main>
  );
}
