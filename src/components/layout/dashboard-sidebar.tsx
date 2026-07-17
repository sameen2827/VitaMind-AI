"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Calculator,
  Droplets,
  Dumbbell,
  FileText,
  Flower2,
  LayoutDashboard,
  Lightbulb,
  MessageCircle,
  Moon,
  Pill,
  Salad,
  Scale,
  ShoppingCart,
  Smile,
  Stethoscope,
  Target,
  Trophy,
  Heart,
  Wind,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_SECTIONS } from "@/lib/constants";

const iconMap = {
  LayoutDashboard,
  MessageCircle,
  Stethoscope,
  Pill,
  Calculator,
  Droplets,
  Moon,
  Scale,
  Smile,
  Salad,
  Dumbbell,
  Lightbulb,
  FileText,
  BarChart3,
  Trophy,
  Target,
  BookOpen,
  Flower2,
  ShoppingCart,
  Heart,
  Wind,
} as const;

interface DashboardSidebarProps {
  onNavigate?: () => void;
  userName?: string | null;
  userEmail?: string | null;
  userRole?: string;
}

export function DashboardSidebar({ onNavigate }: DashboardSidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-[min(19rem,88vw)] shrink-0 flex-col border-r border-border/60 bg-sidebar/95 backdrop-blur-xl lg:w-60 xl:w-[260px]">
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border/60 px-4 xl:h-16 xl:px-5">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/15">
          <Activity className="size-5 text-primary" />
        </div>
        <div>
          <span className="text-base font-bold tracking-tight">VitaMind</span>
          <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">AI Wellness</p>
        </div>
      </div>

      <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto p-2.5 xl:space-y-5 xl:p-3">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground/70">
              {section.title}
            </p>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = iconMap[item.icon as keyof typeof iconMap];
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all xl:py-2.5",
                        active
                          ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-[18px] shrink-0" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
