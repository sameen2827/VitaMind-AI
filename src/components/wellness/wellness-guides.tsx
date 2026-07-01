"use client";

import Link from "next/link";
import { Wind, Flower2, Brain, Activity, Moon, Droplets, Heart, Sparkles } from "lucide-react";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition, ScaleOnHover } from "@/components/shared/motion";

const GUIDES = [
  {
    href: "/wellness/emotion-detector",
    icon: Heart,
    title: "AI Emotion Detection",
    description: "Describe how you feel — get emotion insights and stress tips",
    color: "text-rose-500",
  },
  {
    href: "/wellness/stress-relief",
    icon: Sparkles,
    title: "Stress Relief Guidelines",
    description: "Breathing, grounding, movement, sleep, and connection techniques",
    color: "text-amber-500",
  },
  {
    href: "/planners/exercise?type=BREATHING",
    icon: Wind,
    title: "Breathing Exercises",
    description: "Box breathing, 4-7-8, and diaphragmatic techniques",
    color: "text-cyan-500",
  },
  {
    href: "/planners/exercise?type=YOGA",
    icon: Flower2,
    title: "Yoga Guide",
    description: "Gentle poses with breath cues for flexibility",
    color: "text-emerald-500",
  },
  {
    href: "/planners/exercise?type=MEDITATION",
    icon: Brain,
    title: "Meditation Guide",
    description: "Guided mindfulness sessions for stress relief",
    color: "text-violet-500",
  },
  {
    href: "/planners/exercise?type=STRETCHING",
    icon: Activity,
    title: "Stretching Guide",
    description: "Flexibility routines for recovery and mobility",
    color: "text-amber-500",
  },
  {
    href: "/tips",
    icon: Moon,
    title: "Sleep Improvement",
    description: "AI tips and habits for better rest",
    color: "text-indigo-500",
  },
  {
    href: "/calculators/water",
    icon: Droplets,
    title: "Hydration Reminder",
    description: "Track water intake and hit daily goals",
    color: "text-sky-500",
  },
];

export function WellnessGuides() {
  return (
    <PageTransition className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Wellness Guides</h2>
        <p className="text-sm text-muted-foreground">
          Mind-body practices for holistic wellness
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GUIDES.map((g) => (
          <ScaleOnHover key={g.href}>
            <Link href={g.href}>
              <GlassCard className="h-full p-6 transition-all hover:shadow-lg" glow>
                <g.icon className={`mb-3 size-8 ${g.color}`} />
                <p className="font-semibold">{g.title}</p>
                <p className="mt-2 text-sm text-muted-foreground">{g.description}</p>
              </GlassCard>
            </Link>
          </ScaleOnHover>
        ))}
      </div>
    </PageTransition>
  );
}
