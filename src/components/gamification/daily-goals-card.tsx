"use client";

import { Target, CheckCircle2 } from "lucide-react";
import { GlassCard } from "@/components/shared/glass-card";
import { cn } from "@/lib/utils";

interface Goal {
  id: string;
  title: string;
  target: number;
  current: number;
  completed: boolean;
  type: string;
}

export function DailyGoalsCard({ goals }: { goals: Goal[] }) {
  const completedCount = goals.filter((g) => g.completed).length;

  return (
    <GlassCard className="p-6" glow>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="size-5 text-primary" />
          <h3 className="font-semibold">Today&apos;s Goals</h3>
        </div>
        <span className="text-sm text-muted-foreground">
          {completedCount}/{goals.length} done
        </span>
      </div>
      <div className="space-y-3">
        {goals.map((goal) => {
          const pct = Math.min(Math.round((goal.current / goal.target) * 100), 100);
          return (
            <div key={goal.id} className="flex items-center gap-3">
              <CheckCircle2
                className={cn(
                  "size-5 shrink-0",
                  goal.completed ? "text-emerald-500" : "text-muted-foreground/30",
                )}
              />
              <div className="flex-1">
                <div className="mb-1 flex justify-between text-sm">
                  <span className={goal.completed ? "line-through text-muted-foreground" : ""}>
                    {goal.title}
                  </span>
                  <span className="text-xs text-muted-foreground">{pct}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
