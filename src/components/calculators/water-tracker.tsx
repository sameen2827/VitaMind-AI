"use client";

import { useActionState } from "react";
import { Droplets, Loader2 } from "lucide-react";
import { logWaterAction } from "@/server/actions/trackers";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";

const PRESETS = [250, 500, 750, 1000];

export function WaterTracker({ goal = 2500, today = 0 }: { goal?: number; today?: number }) {
  const [state, action, pending] = useActionState(logWaterAction, {});
  const pct = Math.min(Math.round((today / goal) * 100), 100);

  return (
    <PageTransition className="mx-auto max-w-lg space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Droplets className="size-6 text-cyan-500" />
          Water Intake
        </h2>
        <p className="text-sm text-muted-foreground">Stay hydrated throughout the day</p>
      </div>

      <GlassCard className="p-8 text-center" glow gradient>
        <p className="text-5xl font-bold text-cyan-500">{pct}%</p>
        <p className="mt-2 text-muted-foreground">
          {today}ml / {goal}ml today
        </p>
        <div className="mx-auto mt-4 h-3 max-w-xs overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-primary transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </GlassCard>

      <GlassCard className="p-6">
        <p className="mb-4 text-sm font-medium">Quick log</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PRESETS.map((ml) => (
            <form key={ml} action={action}>
              <input type="hidden" name="amountMl" value={ml} />
              <Button type="submit" variant="outline" className="w-full" disabled={pending}>
                +{ml}ml
              </Button>
            </form>
          ))}
        </div>
        {state.success && (
          <p className="mt-3 text-center text-sm text-emerald-500">Logged!</p>
        )}
      </GlassCard>
    </PageTransition>
  );
}
