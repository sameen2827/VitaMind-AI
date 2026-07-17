import { auth } from "@/lib/auth/config";
import { getWellnessExpansion } from "@/application/wellness-expansion";
import { GlassCard } from "@/components/shared/glass-card";

export const metadata = { title: "Wellness Timeline" };

export default async function TimelinePage() {
  const session = await auth();
  const data = await getWellnessExpansion(session!.user!.id).catch(() => null);
  return (
    <main className="mx-auto max-w-4xl space-y-6">
      <header><h1 className="text-3xl font-bold">Wellness timeline</h1><p className="text-muted-foreground">A durable, deduplicated history of your wellness events.</p></header>
      <ol className="space-y-3">
        {data?.timeline.map((event) => (
          <li key={event.id}><GlassCard className="p-4"><time className="text-xs text-muted-foreground">{event.occurredAt.toLocaleString()}</time><h2 className="font-medium">{event.title}</h2>{event.summary && <p className="text-sm text-muted-foreground">{event.summary}</p>}</GlassCard></li>
        ))}
        {!data?.timeline.length && <li className="text-muted-foreground">Your timeline will appear as you record wellness activity.</li>}
      </ol>
    </main>
  );
}
