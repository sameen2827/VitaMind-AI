"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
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
  LogOut,
  MessageCircle,
  Moon,
  Pill,
  Salad,
  Scale,
  Settings,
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
import { Button } from "@/components/ui/button";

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
}

export function DashboardSidebar({ onNavigate, userName, userEmail }: DashboardSidebarProps) {
  const pathname = usePathname();
  const initials = (userName ?? "U").slice(0, 2).toUpperCase();

  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-border/60 bg-sidebar/95 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-2.5 border-b border-border/60 px-5">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary/15">
          <Activity className="size-5 text-primary" />
        </div>
        <div>
          <span className="text-base font-bold tracking-tight">VitaMind</span>
          <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">AI Wellness</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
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
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all",
                        active
                          ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-[18px]" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border/60 p-3">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-muted/30 p-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{userName ?? "User"}</p>
            <p className="truncate text-[11px] text-muted-foreground">{userEmail}</p>
          </div>
        </div>
        <Button variant="ghost" className="w-full justify-start gap-2 rounded-xl text-[13px]" asChild>
          <Link href="/settings/profile" onClick={onNavigate}>
            <Settings className="size-4" />
            Settings
          </Link>
        </Button>
        <Button
          variant="ghost"
          className="mt-0.5 w-full justify-start gap-2 rounded-xl text-[13px] text-muted-foreground"
          onClick={() => signOut({ callbackUrl: "/" })}
        >
          <LogOut className="size-4" />
          Sign out
        </Button>
      </div>
    </aside>
  );
}
