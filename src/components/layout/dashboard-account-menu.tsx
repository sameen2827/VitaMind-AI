"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Bell,
  Brain,
  ChevronDown,
  CreditCard,
  LogOut,
  Settings,
  Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/shared/glass-card";

interface DashboardAccountMenuProps {
  userName?: string | null;
  userEmail?: string | null;
  userRole?: string;
}

const accountLinks = [
  { href: "/settings/profile", label: "Settings", icon: Settings },
  { href: "/settings/enterprise", label: "Privacy & connections", icon: Shield },
  { href: "/settings/subscription", label: "Subscription", icon: CreditCard },
  { href: "/settings/memories", label: "AI Memory", icon: Brain },
  { href: "/settings/notifications", label: "Notification settings", icon: Bell },
] as const;

export function DashboardAccountMenu({
  userName,
  userEmail,
  userRole,
}: DashboardAccountMenuProps) {
  const [open, setOpen] = useState(false);
  const initials = (userName ?? "U").slice(0, 2).toUpperCase();
  const showOperations =
    userRole && ["ADMIN", "SUPPORT", "MODERATOR"].includes(userRole);

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        className="h-9 gap-2 rounded-xl px-1.5 sm:px-2"
        onClick={() => setOpen((current) => !current)}
        aria-label="Open account menu"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
          {initials}
        </span>
        <span className="hidden max-w-28 truncate text-xs font-medium md:inline">
          {userName ?? "Account"}
        </span>
        <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" />
      </Button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close account menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <GlassCard
            className="absolute right-0 top-11 z-50 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden p-0 shadow-2xl"
            role="menu"
          >
            <div className="border-b border-border/60 p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{userName ?? "User"}</p>
                  <p className="truncate text-xs text-muted-foreground">{userEmail}</p>
                </div>
              </div>
            </div>

            <div className="p-2">
              {accountLinks.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon className="size-4 shrink-0" />
                  {label}
                </Link>
              ))}

              {showOperations && (
                <Link
                  href="/admin"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Shield className="size-4 shrink-0" />
                  Operations
                </Link>
              )}
            </div>

            <div className="border-t border-border/60 p-2">
              <button
                type="button"
                role="menuitem"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <LogOut className="size-4 shrink-0" />
                Sign out
              </button>
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
}
