"use client";

import { useState } from "react";
import { Salad, Loader2, Sparkles, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { DIET_TYPE_LABELS } from "@/lib/ai/prompts";
import { postJson } from "@/lib/api/fetch-json";
import Link from "next/link";

const PLAN_TYPES = [
  "STANDARD", "PAKISTANI", "VEGETARIAN", "WEIGHT_LOSS", "MUSCLE_GAIN", "SEVEN_DAY",
] as const;

interface Meal {
  dayOfWeek: number;
  mealType: string;
  description: string;
  calories: number | null;
}

interface DietPlan {
  id: string;
  name: string;
  planType: string;
  targetCalories: number | null;
  groceryList: string[];
  meals: Meal[];
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DietPlanner({ plan }: { plan: DietPlan | null }) {
  const [currentPlan, setCurrentPlan] = useState(plan);
  const [preferences, setPreferences] = useState("");
  const [planType, setPlanType] = useState<string>("STANDARD");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const result = await postJson<{ plan?: DietPlan }>(
        "/api/v1/ai/diet-plan",
        { preferences, planType },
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
          <Salad className="size-6 text-emerald-500" />
          AI Meal Planner
        </h2>
      </div>

      <GlassCard className="p-6" glow>
        <p className="mb-3 text-sm font-medium">Plan type</p>
        <div className="mb-4 flex flex-wrap gap-2">
          {PLAN_TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setPlanType(t)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                planType === t
                  ? "border-primary bg-primary/15 text-primary"
                  : "hover:bg-muted/50"
              }`}
            >
              {DIET_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        <Textarea
          value={preferences}
          onChange={(e) => setPreferences(e.target.value)}
          placeholder="Preferences, allergies, calorie targets..."
          rows={2}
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
        <>
          <GlassCard className="p-6" gradient>
            <h3 className="text-lg font-semibold">{currentPlan.name}</h3>
            <p className="text-sm text-muted-foreground">
              {DIET_TYPE_LABELS[currentPlan.planType]} · {currentPlan.targetCalories} kcal/day
            </p>
            <div className="mt-6 space-y-4">
              {DAYS.map((day, dayIndex) => {
                const dayMeals = currentPlan.meals.filter((m) => m.dayOfWeek === dayIndex);
                if (!dayMeals.length) return null;
                return (
                  <div key={day}>
                    <p className="mb-2 font-medium text-primary">{day}</p>
                    <div className="space-y-2">
                      {dayMeals.map((meal, i) => (
                        <div key={i} className="rounded-lg bg-muted/30 p-3 text-sm">
                          <span className="font-medium capitalize">{meal.mealType.toLowerCase()}</span>
                          <p className="text-muted-foreground">{meal.description}</p>
                          {meal.calories && <p className="mt-1 text-xs">{meal.calories} kcal</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {currentPlan.groceryList.length > 0 && (
            <GlassCard className="p-6" glow>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-semibold">
                  <ShoppingCart className="size-5" /> Grocery List
                </h3>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/planners/grocery?planId=${currentPlan.id}`}>Full list</Link>
                </Button>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {currentPlan.groceryList.map((item, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm">
                    <span className="size-1.5 rounded-full bg-primary" />
                    {item}
                  </li>
                ))}
              </ul>
            </GlassCard>
          )}
        </>
      )}
    </PageTransition>
  );
}
