import { notFound } from "next/navigation";
import { getDrugById } from "@/lib/fda/openfda-client";
import { GlassCard } from "@/components/shared/glass-card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle } from "lucide-react";

export default async function DrugDetailPage({
  params,
}: {
  params: Promise<{ drugSlug: string }>;
}) {
  const { drugSlug } = await params;
  const drug = await getDrugById(decodeURIComponent(drugSlug));
  if (!drug) notFound();

  const sections = [
    { title: "Uses / Indications", items: drug.indications.length ? drug.indications : drug.purpose },
    { title: "Warnings", items: drug.warnings },
    { title: "Side Effects", items: drug.adverseReactions },
    { title: "Drug Class", items: drug.drugClass },
    { title: "General Dosage Information", items: drug.dosage },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">{drug.brandName}</h2>
        <p className="text-muted-foreground">{drug.genericName}</p>
        <p className="mt-1 text-sm text-muted-foreground">{drug.manufacturer}</p>
      </div>

      <GlassCard className="flex gap-3 border-amber-500/30 bg-amber-500/10 p-4">
        <AlertTriangle className="size-5 shrink-0 text-amber-500" />
        <p className="text-sm">
          This information is from OpenFDA labels for educational purposes only.
          Do not use it to self-medicate. Always follow your prescriber&apos;s instructions.
        </p>
      </GlassCard>

      {sections.map(
        (section) =>
          section.items.length > 0 && (
            <GlassCard key={section.title} className="p-6" glow>
              <h3 className="mb-4 font-semibold">{section.title}</h3>
              <div className="space-y-3">
                {section.items.map((item, i) => (
                  <p key={i} className="text-sm leading-relaxed text-muted-foreground">
                    {item.slice(0, 500)}
                    {item.length > 500 ? "..." : ""}
                  </p>
                ))}
              </div>
            </GlassCard>
          ),
      )}

      {drug.drugClass.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {drug.drugClass.map((c) => (
            <Badge key={c} variant="secondary">
              {c}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
