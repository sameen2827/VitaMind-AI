import { auth } from "@/lib/auth/config";
import { getWellnessExpansion } from "@/application/wellness-expansion";
import { BodyCompositionForm } from "@/components/wellness-expansion/wellness-forms";
import { GlassCard } from "@/components/shared/glass-card";

export const metadata = { title: "Body Composition" };

export default async function BodyCompositionPage() {
  const session = await auth();
  const data = await getWellnessExpansion(session!.user!.id).catch(() => null);
  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header><h1 className="text-3xl font-bold">Body composition</h1><p className="text-muted-foreground">Track measurements over time. BMI is calculated only when weight and height are supplied.</p></header>
      <GlassCard className="p-6"><BodyCompositionForm /></GlassCard>
      <section className="space-y-3" aria-label="Measurement history">
        {data?.body.map((item) => (
          <GlassCard key={item.id} className="p-4">
            <h2 className="font-medium">{item.measuredAt.toLocaleDateString()}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {[
                item.weightKg != null && `${item.weightKg} kg`,
                item.bodyFatPct != null && `${item.bodyFatPct}% fat`,
                item.muscleMassKg != null && `${item.muscleMassKg} kg muscle`,
                item.waistCm != null && `${item.waistCm} cm waist`,
                item.bmi != null && `BMI ${item.bmi}`,
              ].filter(Boolean).join(" · ")}
            </p>
          </GlassCard>
        ))}
      </section>
    </main>
  );
}
