import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassCard } from "@/components/shared/glass-card";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: { value: string; positive?: boolean };
  className?: string;
  accent?: "emerald" | "cyan" | "violet" | "amber" | "rose";
}

const accentMap = {
  emerald: "from-emerald-500/20 to-emerald-500/5 text-emerald-500",
  cyan: "from-cyan-500/20 to-cyan-500/5 text-cyan-500",
  violet: "from-violet-500/20 to-violet-500/5 text-violet-500",
  amber: "from-amber-500/20 to-amber-500/5 text-amber-500",
  rose: "from-rose-500/20 to-rose-500/5 text-rose-500",
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  className,
  accent = "emerald",
}: StatCardProps) {
  return (
    <GlassCard className={cn("relative overflow-hidden p-5", className)} glow>
      <div
        className={cn(
          "absolute -right-4 -top-4 size-24 rounded-full bg-gradient-to-br opacity-60 blur-2xl",
          accentMap[accent],
        )}
      />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
          {subtitle && (
            <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
          )}
          {trend && (
            <p
              className={cn(
                "mt-2 text-xs font-medium",
                trend.positive ? "text-emerald-500" : "text-rose-500",
              )}
            >
              {trend.value}
            </p>
          )}
        </div>
        <div
          className={cn(
            "flex size-11 items-center justify-center rounded-xl bg-gradient-to-br",
            accentMap[accent],
          )}
        >
          <Icon className="size-5" />
        </div>
      </div>
    </GlassCard>
  );
}
