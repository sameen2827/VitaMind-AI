"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Dumbbell, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { postJson } from "@/lib/api/fetch-json";
import { EXERCISE_TYPE_LABELS } from "@/lib/ai/prompts";

const PLAN_TYPES = [
  "STANDARD", "HOME", "GYM", "FAT_LOSS", "MUSCLE_GAIN",
  "STRETCHING", "YOGA", "MEDITATION", "BREATHING",
] as const;

interface Workout {
  dayOfWeek: number;
  exercise: string;
  sets: number | null;
  reps: number | null;
  durationMin: number | null;
}

interface ExercisePlan {
  id: string;
  name: string;
  planType: string;
  goal: string;
  difficulty: string;
  guide: string | null;
  workouts: Workout[];
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function ExercisePlanner({ plan }: { plan: ExercisePlan | null }) {
  const searchParams = useSearchParams();
  const [currentPlan, setCurrentPlan] = useState(plan);
  const [goal, setGoal] = useState("");
  const [planType, setPlanType] = useState<string>("STANDARD");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const type = searchParams.get("type");
    if (type && PLAN_TYPES.includes(type as typeof PLAN_TYPES[number])) {
      setPlanType(type);
    }
  }, [searchParams]);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const result = await postJson<{ plan?: ExercisePlan }>(
        "/api/v1/ai/exercise-plan",
        {
          goal: goal || EXERCISE_TYPE_LABELS[planType as keyof typeof EXERCISE_TYPE_LABELS],
          planType,
        },
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.data.plan) setCurrentPlan(result.data.plan);
      else setError("No plan was returned. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageTransition className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Dumbbell className="size-6 text-violet-500" />
          AI Exercise Coach
        </h2>
      </div>

      <GlassCard className="p-6" glow>
        <p className="mb-3 text-sm font-medium">Workout type</p>
        <div className="mb-4 flex flex-wrap gap-2">
          {PLAN_TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setPlanType(t)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                planType === t ? "border-primary bg-primary/15 text-primary" : "hover:bg-muted/50"
              }`}
            >
              {EXERCISE_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        <Input
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="Your fitness goal (optional for guides)..."
        />
        <Button className="mt-4" onClick={generate} disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="animate-spin" /> Generating plan (10–30s)...
            </>
          ) : (
            <>
              <Sparkles className="size-4" /> Generate plan
            </>
          )}
        </Button>
        {error && (
          <p className="mt-3 text-sm text-destructive">{error}</p>
        )}
      </GlassCard>

      {currentPlan && (
        <GlassCard className="p-6" gradient>
          <h3 className="text-lg font-semibold">{currentPlan.name}</h3>
          <p className="text-sm text-muted-foreground">
            {EXERCISE_TYPE_LABELS[currentPlan.planType]} · {currentPlan.difficulty}
          </p>
          {currentPlan.guide && (
            <div className="mt-4 rounded-xl bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-wrap">
              {currentPlan.guide}
            </div>
          )}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {currentPlan.workouts.map((w, i) => (
              <div key={i} className="rounded-xl bg-muted/30 p-4">
                <p className="text-xs font-medium text-primary">{DAYS[w.dayOfWeek]}</p>
                <p className="mt-1 font-medium">{w.exercise}</p>
                <p className="text-xs text-muted-foreground">
                  {w.sets && `${w.sets} sets`}
                  {w.reps && ` × ${w.reps} reps`}
                  {w.durationMin && ` · ${w.durationMin} min`}
                </p>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </PageTransition>
  );
}
