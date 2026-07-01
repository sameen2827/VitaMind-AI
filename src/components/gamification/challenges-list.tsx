"use client";

import { Target, Loader2 } from "lucide-react";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";

interface Challenge {
  id: string;
  title: string;
  description: string;
  target: number;
  xpReward: number;
  userProgress: { progress: number; status: string } | null;
}

export function ChallengesList({ challenges }: { challenges: Challenge[] }) {
  return (
    <PageTransition className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Target className="size-6 text-primary" />
          Weekly Challenges
        </h2>
        <p className="text-sm text-muted-foreground">Complete challenges to earn XP and achievements</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {challenges.map((c) => {
          const progress = c.userProgress?.progress ?? 0;
          const pct = Math.min(Math.round((progress / c.target) * 100), 100);
          const done = c.userProgress?.status === "COMPLETED";

          return (
            <GlassCard key={c.id} className="p-6" glow={done}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{c.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
                </div>
                {done && <Badge className="bg-emerald-500/15 text-emerald-600">Done</Badge>}
              </div>
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs">
                  <span>{progress}/{c.target}</span>
                  <span className="text-muted-foreground">+{c.xpReward} XP</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-violet-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </PageTransition>
  );
}
