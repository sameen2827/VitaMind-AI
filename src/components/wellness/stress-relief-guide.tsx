"use client";

import Link from "next/link";
import {
  Wind,
  Brain,
  Activity,
  Flower2,
  Moon,
  Heart,
  ChevronRight,
} from "lucide-react";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { Button } from "@/components/ui/button";
import { STRESS_RELIEF_GUIDELINES } from "@/lib/wellness/stress-guidelines";

const ICONS = {
  Wind,
  Brain,
  Activity,
  Flower2,
  Moon,
  Heart,
} as const;

export function StressReliefGuide() {
  return (
    <PageTransition className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Stress Relief Guidelines</h2>
        <p className="text-sm text-muted-foreground">
          Evidence-informed techniques for calming stress — use what fits your situation.
        </p>
      </div>

      <GlassCard className="p-5" gradient glow>
        <p className="text-sm leading-relaxed text-muted-foreground">
          <strong className="text-foreground">When to seek help:</strong> If stress lasts
          more than 2 weeks, affects sleep or daily life, or you have thoughts of self-harm,
          contact a mental health professional or emergency services immediately.
        </p>
        <Button className="mt-4" variant="outline" asChild>
          <Link href="/wellness/emotion-detector">
            Check how you feel with AI <ChevronRight className="size-4" />
          </Link>
        </Button>
      </GlassCard>

      <div className="grid gap-4 lg:grid-cols-2">
        {STRESS_RELIEF_GUIDELINES.map((guide) => {
          const Icon = ICONS[guide.icon as keyof typeof ICONS] ?? Wind;
          return (
            <GlassCard key={guide.id} className="p-6" glow>
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <Icon className="size-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">{guide.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{guide.summary}</p>
                </div>
              </div>
              <ol className="mt-4 space-y-2">
                {guide.steps.map((step, i) => (
                  <li key={i} className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{i + 1}.</span> {step}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs text-primary">
                Best when: {guide.whenToUse}
              </p>
            </GlassCard>
          );
        })}
      </div>

      <GlassCard className="p-6">
        <h3 className="font-semibold">Quick daily stress routine (15 min)</h3>
        <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li>1. Morning: 2 minutes of box breathing after waking.</li>
          <li>2. Midday: 5-minute walk or stretch break.</li>
          <li>3. Evening: 5-4-3-2-1 grounding or journal 3 lines about your day.</li>
          <li>4. Night: Screen-free wind-down + 4-7-8 breathing in bed.</li>
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" asChild>
            <Link href="/planners/exercise?type=BREATHING">Breathing plan</Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/coach">Ask AI Coach</Link>
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link href="/wellness/journal">Write in journal</Link>
          </Button>
        </div>
      </GlassCard>
    </PageTransition>
  );
}
