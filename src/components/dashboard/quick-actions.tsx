"use client";

import Link from "next/link";
import {
  Droplets,
  MessageCircle,
  Moon,
  Salad,
  Smile,
  Scale,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ACTIONS = [
  { href: "/calculators/water", label: "Log Water", icon: Droplets, color: "from-cyan-500/20 to-cyan-500/5 text-cyan-600" },
  { href: "/trackers/mood", label: "Log Mood", icon: Smile, color: "from-amber-500/20 to-amber-500/5 text-amber-600" },
  { href: "/trackers/sleep", label: "Log Sleep", icon: Moon, color: "from-violet-500/20 to-violet-500/5 text-violet-600" },
  { href: "/coach", label: "AI Coach", icon: MessageCircle, color: "from-emerald-500/20 to-emerald-500/5 text-emerald-600" },
  { href: "/trackers/weight", label: "Log Weight", icon: Scale, color: "from-blue-500/20 to-blue-500/5 text-blue-600" },
  { href: "/planners/diet", label: "Meal Plan", icon: Salad, color: "from-rose-500/20 to-rose-500/5 text-rose-600" },
];

export function QuickActions() {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {ACTIONS.map((action) => (
        <Link
          key={action.href}
          href={action.href}
          className="group flex flex-col items-center gap-2 rounded-2xl border border-border/60 bg-card/50 p-4 transition-all hover:border-primary/30 hover:bg-card hover:shadow-md"
        >
          <div
            className={cn(
              "flex size-11 items-center justify-center rounded-xl bg-gradient-to-br transition-transform group-hover:scale-105",
              action.color,
            )}
          >
            <action.icon className="size-5" />
          </div>
          <span className="text-center text-xs font-medium text-muted-foreground group-hover:text-foreground">
            {action.label}
          </span>
        </Link>
      ))}
    </div>
  );
}
