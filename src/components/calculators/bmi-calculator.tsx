"use client";

import { useActionState } from "react";
import { Calculator, Loader2 } from "lucide-react";
import { calculateBmiAction } from "@/server/actions/trackers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";

export function BmiCalculator() {
  const [state, action, pending] = useActionState(calculateBmiAction, {});

  return (
    <PageTransition className="mx-auto max-w-lg space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Calculator className="size-6 text-primary" />
          BMI Calculator
        </h2>
        <p className="text-sm text-muted-foreground">
          Body Mass Index for general wellness awareness
        </p>
      </div>

      <GlassCard className="p-8" gradient glow>
        <form action={action} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="weightKg">Weight (kg)</Label>
            <Input id="weightKg" name="weightKg" type="number" step="0.1" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="heightCm">Height (cm)</Label>
            <Input id="heightCm" name="heightCm" type="number" step="0.1" required />
          </div>

          {state.error && (
            <p className="text-sm text-destructive">{state.error}</p>
          )}

          {state.bmi && (
            <div className="rounded-xl bg-primary/10 p-6 text-center">
              <p className="text-4xl font-bold text-primary">{state.bmi}</p>
              <p className="mt-1 text-sm font-medium">{state.category}</p>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : "Calculate BMI"}
          </Button>
        </form>
      </GlassCard>
    </PageTransition>
  );
}
