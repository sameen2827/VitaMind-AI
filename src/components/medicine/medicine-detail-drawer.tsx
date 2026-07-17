"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  Baby,
  Building2,
  CalendarDays,
  FileText,
  FlaskConical,
  Package,
  Pill,
  Route,
  ShieldAlert,
  Stethoscope,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  INFORMATION_NOT_AVAILABLE,
  OPENFDA_DOCUMENTATION_URL,
  type FdaDrugResult,
} from "@/lib/fda/openfda-client";

interface MedicineDetailDrawerProps {
  drug: FdaDrugResult | null;
  onClose: () => void;
}

export function MedicineDetailDrawer({
  drug,
  onClose,
}: MedicineDetailDrawerProps) {
  if (!drug) return null;

  const sections = [
    {
      title: "Description",
      icon: FileText,
      items: drug.description,
    },
    {
      title: "Official uses and indications",
      icon: Stethoscope,
      items: drug.indications.length ? drug.indications : drug.purpose,
    },
    {
      title: "Important warnings",
      icon: ShieldAlert,
      items: [
        ...drug.boxedWarnings,
        ...drug.warnings,
        ...drug.contraindications,
      ],
      urgent: true,
    },
    {
      title: "FDA label instructions",
      icon: FileText,
      items: drug.dosage,
    },
    {
      title: "Drug interactions",
      icon: FlaskConical,
      items: drug.interactions,
    },
    {
      title: "Side effects and adverse reactions",
      icon: AlertTriangle,
      items: drug.adverseReactions,
    },
    {
      title: "Storage instructions",
      icon: Package,
      items: drug.storage,
    },
    {
      title: "Pregnancy and breastfeeding",
      icon: Stethoscope,
      items: drug.pregnancyWarning,
    },
    {
      title: "Pediatric information",
      icon: Baby,
      items: drug.pediatricInformation,
    },
    {
      title: "Package information",
      icon: Package,
      items: drug.packageDescription,
    },
  ];

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-background/75 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-[71] flex w-full max-w-2xl flex-col border-l border-border/70 bg-background shadow-2xl focus:outline-none">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border/70 bg-background/95 p-5 backdrop-blur-xl sm:p-6">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge>{drug.category}</Badge>
              <Badge variant="outline">Educational use only</Badge>
            </div>
            <Dialog.Title asChild>
              <h2 className="truncate text-2xl font-bold">{drug.medicineName}</h2>
            </Dialog.Title>
            <Dialog.Description className="sr-only">
              Official OpenFDA label details and safety information for {drug.medicineName}.
            </Dialog.Description>
            {drug.genericName !== INFORMATION_NOT_AVAILABLE && (
              <p className="mt-1 text-sm text-muted-foreground">
                Generic: {drug.genericName}
              </p>
            )}
          </div>
          <Dialog.Close asChild>
            <Button type="button" variant="ghost" size="icon" aria-label="Close details">
              <X />
            </Button>
          </Dialog.Close>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          <section className="rounded-2xl border border-primary/25 bg-primary/10 p-5">
            <div className="flex items-center gap-2 text-primary">
              <Pill className="size-5" />
              <h3 className="font-semibold">Medicine purpose</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed">{drug.purposeSummary}</p>
          </section>

          <section className="grid gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:grid-cols-2">
            <DetailFact icon={Pill} label="Brand name" value={drug.brandName} />
            <DetailFact icon={Building2} label="Manufacturer" value={drug.manufacturer} />
            <DetailFact
              icon={FlaskConical}
              label="Active ingredients"
              value={drug.activeIngredients.join(", ") || INFORMATION_NOT_AVAILABLE}
            />
            <DetailFact
              icon={Route}
              label="Route"
              value={drug.route.join(", ") || INFORMATION_NOT_AVAILABLE}
            />
            <DetailFact
              icon={CalendarDays}
              label="Label last updated"
              value={drug.lastUpdated ?? INFORMATION_NOT_AVAILABLE}
            />
          </section>

          {sections.map(({ title, icon: Icon, items, urgent }) => (
            <details
              key={title}
              className={`group rounded-2xl border p-4 ${
                urgent
                  ? "border-amber-500/30 bg-amber-500/5"
                  : "border-border/70 bg-card/40"
              }`}
              open={title === "Official uses and indications" || urgent}
            >
              <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Icon className={`size-4 ${urgent ? "text-amber-500" : "text-primary"}`} />
                {title}
              </summary>
              <div className="mt-4 space-y-3 border-t border-border/60 pt-4">
                {items.length > 0 ? (
                  items.map((item, index) => (
                    <p key={`${title}-${index}`} className="text-sm leading-7 text-muted-foreground">
                      {item}
                    </p>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Information not available in this FDA label.
                  </p>
                )}
              </div>
            </details>
          ))}

          {drug.drugClass.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold">Drug classification</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {drug.drugClass.map((item) => (
                  <Badge key={item} variant="secondary">
                    {item}
                  </Badge>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-destructive/25 bg-destructive/5 p-5">
            <div className="flex gap-3">
              <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
              <div className="space-y-2 text-sm">
                <h3 className="font-semibold">Medical disclaimer</h3>
                <p className="text-muted-foreground">
                  Educational use only. Do not self-medicate. This page cannot verify whether
                  this medicine is appropriate for you, check every interaction, or provide a
                  personalized dose. Consult your doctor or pharmacist before starting,
                  stopping, combining, or changing any medicine.
                </p>
                <p className="font-medium text-destructive">
                  For a severe reaction, overdose, breathing difficulty, or other emergency,
                  contact your local emergency service or poison-control center immediately.
                </p>
              </div>
            </div>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4 text-xs text-muted-foreground">
            <span>Source: official OpenFDA drug label data</span>
            <a
              href={drug.sourceUrl || OPENFDA_DOCUMENTATION_URL}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary hover:underline"
            >
              View FDA label information
            </a>
          </footer>
        </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DetailFact({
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
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-0.5 break-words text-sm">{value}</p>
      </div>
    </div>
  );
}
