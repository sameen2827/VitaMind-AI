import { notFound } from "next/navigation";
import {
  getDrugById,
  INFORMATION_NOT_AVAILABLE,
} from "@/lib/fda/openfda-client";
import { GlassCard } from "@/components/shared/glass-card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Building2, CalendarDays, FlaskConical, Pill, Route } from "lucide-react";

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
    { title: "Description", items: drug.description },
    { title: "Warnings", items: [...drug.boxedWarnings, ...drug.warnings, ...drug.contraindications] },
    { title: "Side Effects", items: drug.adverseReactions },
    { title: "Drug Interactions", items: drug.interactions },
    { title: "FDA Label Instructions", items: drug.dosage },
    { title: "Storage Instructions", items: drug.storage },
    { title: "Pregnancy and Breastfeeding", items: drug.pregnancyWarning },
    { title: "Pediatric Information", items: drug.pediatricInformation },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="mb-2 flex flex-wrap gap-2">
          <Badge>{drug.category}</Badge>
          <Badge variant="outline">Educational use only</Badge>
        </div>
        <h2 className="text-2xl font-bold">{drug.medicineName}</h2>
        {drug.genericName !== INFORMATION_NOT_AVAILABLE && (
          <p className="text-muted-foreground">Generic: {drug.genericName}</p>
        )}
      </div>

      <GlassCard className="border-primary/25 bg-primary/10 p-5">
        <h3 className="flex items-center gap-2 font-semibold text-primary">
          <Pill className="size-5" /> Medicine purpose
        </h3>
        <p className="mt-3 text-sm leading-relaxed">{drug.purposeSummary}</p>
      </GlassCard>

      <GlassCard className="grid gap-4 p-5 sm:grid-cols-2">
        <Fact icon={Building2} label="Manufacturer" value={drug.manufacturer} />
        <Fact
          icon={FlaskConical}
          label="Active ingredients"
          value={drug.activeIngredients.join(", ") || INFORMATION_NOT_AVAILABLE}
        />
        <Fact icon={Route} label="Route" value={drug.route.join(", ") || INFORMATION_NOT_AVAILABLE} />
        <Fact
          icon={CalendarDays}
          label="Label last updated"
          value={drug.lastUpdated ?? INFORMATION_NOT_AVAILABLE}
        />
      </GlassCard>

      <GlassCard className="flex gap-3 border-amber-500/30 bg-amber-500/10 p-4">
        <AlertTriangle className="size-5 shrink-0 text-amber-500" />
        <p className="text-sm">
          This information is from OpenFDA labels for educational purposes only. Do not
          self-medicate or change a dose. Consult your doctor or pharmacist and always follow
          your prescriber&apos;s instructions. Contact local emergency services immediately
          for a severe reaction, overdose, or breathing difficulty.
        </p>
      </GlassCard>

      {sections.map((section) => (
        <GlassCard key={section.title} className="p-6" glow>
          <h3 className="mb-4 font-semibold">{section.title}</h3>
          <div className="space-y-3">
            {section.items.length > 0 ? (
              section.items.map((item, i) => (
                <p key={i} className="text-sm leading-relaxed text-muted-foreground">
                  {item}
                </p>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                Information not available in this FDA label.
              </p>
            )}
          </div>
        </GlassCard>
      ))}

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

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Pill;
  label: string;
  value: string;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-sm">{value}</p>
      </div>
    </div>
  );
}
