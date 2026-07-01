import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/shared/glass-card";

interface EmptyChartProps {
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
}

export function EmptyChartState({
  title,
  description = "Start logging to see your trends here.",
  actionLabel = "Log data",
  actionHref = "/trackers/weight",
}: EmptyChartProps) {
  return (
    <GlassCard className="flex h-[220px] flex-col items-center justify-center p-6 text-center">
      <BarChart3 className="mb-3 size-10 text-muted-foreground/40" />
      <p className="font-medium text-sm">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-muted-foreground">{description}</p>
      {actionHref && (
        <Button variant="outline" size="sm" className="mt-4" asChild>
          <Link href={actionHref}>{actionLabel}</Link>
        </Button>
      )}
    </GlassCard>
  );
}
