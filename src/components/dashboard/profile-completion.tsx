"use client";

import Link from "next/link";
import { GlassCard } from "@/components/shared/glass-card";
import { Button } from "@/components/ui/button";

export function ProfileCompletion({ percent }: { percent: number }) {
  return (
    <GlassCard className="flex items-center gap-4 p-4" glow>
      <div className="relative size-12">
        <svg className="size-12 -rotate-90" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3" className="text-muted/30" />
          <circle
            cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3"
            strokeDasharray={`${percent} 100`}
            className="text-primary"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">
          {percent}%
        </span>
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium">Complete your health profile</p>
        <p className="text-xs text-muted-foreground">Unlock personalized AI coaching</p>
      </div>
      <Button size="sm" variant="outline" asChild>
        <Link href="/settings/profile">Complete</Link>
      </Button>
    </GlassCard>
  );
}
