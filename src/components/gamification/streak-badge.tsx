"use client";

import { Flame } from "lucide-react";
import { GlassCard } from "@/components/shared/glass-card";

interface StreakBadgeProps {
  current: number;
  longest: number;
}

export function StreakBadge({ current, longest }: StreakBadgeProps) {
  return (
    <GlassCard className="inline-flex items-center gap-3 px-4 py-2" glow>
      <div className="flex size-10 items-center justify-center rounded-xl bg-orange-500/15">
        <Flame className="size-5 text-orange-500" />
      </div>
      <div>
        <p className="text-lg font-bold leading-none">{current} day streak</p>
        <p className="text-xs text-muted-foreground">Best: {longest} days</p>
      </div>
    </GlassCard>
  );
}
