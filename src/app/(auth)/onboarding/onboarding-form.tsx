"use client";

import { useActionState, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Loader2, Sparkles } from "lucide-react";
import {
  completeOnboardingAction,
  skipOnboardingAction,
  type OnboardingState,
} from "@/server/actions/onboarding";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/shared/glass-card";
import { FadeIn } from "@/components/shared/motion";

const GOALS = [
  "Lose weight",
  "Build muscle",
  "Improve sleep",
  "Reduce stress",
  "Eat healthier",
  "Stay active",
];

const UNLOCKS = [
  "AI Health Coach",
  "Meal & Exercise Planners",
  "Symptom Checker",
  "Water, sleep & mood trackers",
  "Weekly reports & analytics",
];

export default function OnboardingForm() {
  const { update } = useSession();
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [state, action, pending] = useActionState<OnboardingState, FormData>(
    completeOnboardingAction,
    {},
  );
  const [skipState, skipAction, skipPending] = useActionState<OnboardingState, FormData>(
    async () => skipOnboardingAction(),
    {},
  );

  const finishing = pending || skipPending;

  useEffect(() => {
    if (state.success || skipState.success) {
      update().then(() => {
        window.location.href = "/dashboard";
      });
    }
  }, [state.success, skipState.success, update]);

  function toggleGoal(goal: string) {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal],
    );
  }

  return (
    <FadeIn>
      <GlassCard className="p-8" gradient glow>
        <h1 className="text-2xl font-bold">Let&apos;s personalize your experience</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          One quick step unlocks your full VitaMind dashboard — meal planner, AI coach,
          trackers, and more.
        </p>

        <div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Unlocks after setup
          </p>
          <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
            {UNLOCKS.map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Sparkles className="size-3 shrink-0 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <form action={action} className="mt-8 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="heightCm">Height (cm)</Label>
            <Input
              id="heightCm"
              name="heightCm"
              type="number"
              placeholder="170"
              defaultValue="170"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="activityLevel">Activity level</Label>
            <select
              id="activityLevel"
              name="activityLevel"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              defaultValue="sedentary"
              required
            >
              <option value="sedentary">Sedentary</option>
              <option value="light">Lightly active</option>
              <option value="moderate">Moderately active</option>
              <option value="active">Active</option>
              <option value="very_active">Very active</option>
            </select>
          </div>

          <div className="space-y-2">
            <Label>
              Health goals{" "}
              <span className="text-destructive">(select at least one)</span>
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {GOALS.map((goal) => {
                const checked = selectedGoals.includes(goal);
                return (
                  <label
                    key={goal}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition-colors ${
                      checked
                        ? "border-primary bg-primary/10"
                        : "border-input hover:bg-muted/50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="healthGoals"
                      value={goal}
                      checked={checked}
                      onChange={() => toggleGoal(goal)}
                    />
                    {goal}
                  </label>
                );
              })}
            </div>
            {selectedGoals.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Pick one or more goals above, then click Complete setup.
              </p>
            )}
          </div>

          {(state.error || skipState.error) && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.error ?? skipState.error}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={finishing || selectedGoals.length === 0}
          >
            {pending ? (
              <>
                <Loader2 className="animate-spin" /> Setting up...
              </>
            ) : (
              "Complete setup & open dashboard"
            )}
          </Button>
        </form>

        <form action={skipAction} className="mt-3">
          <Button
            type="submit"
            variant="ghost"
            className="w-full text-muted-foreground"
            disabled={finishing}
          >
            {skipPending ? (
              <>
                <Loader2 className="animate-spin" /> Opening dashboard...
              </>
            ) : (
              "Skip for now — explore the app"
            )}
          </Button>
        </form>
      </GlassCard>
    </FadeIn>
  );
}
