"use client";

import { Trophy, Lock } from "lucide-react";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface Achievement {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  unlocked: boolean;
  unlockedAt?: Date | null;
}

export function AchievementsGrid({
  achievements,
  totalXp,
}: {
  achievements: Achievement[];
  totalXp: number;
}) {
  const unlocked = achievements.filter((a) => a.unlocked).length;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <Trophy className="size-6 text-amber-500" />
            Achievements
          </h2>
          <p className="text-sm text-muted-foreground">
            {unlocked}/{achievements.length} unlocked · {totalXp} total XP
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {achievements.map((a) => (
          <GlassCard
            key={a.id}
            className={cn(
              "p-5 transition-all",
              !a.unlocked && "opacity-60",
            )}
            glow={a.unlocked}
          >
            <div className="flex items-start gap-4">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted/50 text-2xl">
                {a.unlocked ? a.icon : <Lock className="size-5 text-muted-foreground" />}
              </div>
              <div>
                <p className="font-semibold">{a.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{a.description}</p>
                <Badge variant="secondary" className="mt-2 text-[10px]">
                  +{a.xpReward} XP
                </Badge>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>
    </PageTransition>
  );
}
