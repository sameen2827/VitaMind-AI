"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun, Menu, Search } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { DashboardSidebar } from "./dashboard-sidebar";
import { NotificationBell } from "./notification-bell";
import { DashboardAccountMenu } from "./dashboard-account-menu";
import { useState } from "react";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  createdAt: string;
}

import { getDashboardPageTitle } from "@/lib/constants/page-titles";

interface DashboardHeaderProps {
  userName?: string | null;
  userEmail?: string | null;
  userRole?: string;
  notifications?: Notification[];
  unreadCount?: number;
}

export function DashboardHeader({
  userName,
  userEmail,
  userRole,
  notifications = [],
  unreadCount = 0,
}: DashboardHeaderProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const pageTitle = getDashboardPageTitle(pathname);

  return (
    <>
      <header className="z-40 flex h-14 shrink-0 items-center justify-between border-b border-border/60 bg-background/80 px-3 backdrop-blur-xl sm:px-5 lg:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl lg:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="size-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold capitalize">{pageTitle}</h1>
            <p className="text-[11px] text-muted-foreground lg:hidden">
              {userName?.split(" ")[0] ?? "Welcome"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="icon" className="hidden rounded-xl sm:flex" asChild>
            <Link href="/medicine" aria-label="Search">
              <Search className="size-4" />
            </Link>
          </Button>
          <NotificationBell notifications={notifications} unreadCount={unreadCount} />
          <DashboardAccountMenu
            userName={userName}
            userEmail={userEmail}
            userRole={userRole}
          />
          <Button
            variant="ghost"
            size="icon"
            className="rounded-xl"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
          >
            {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 max-w-[88vw] shadow-2xl">
            <DashboardSidebar onNavigate={() => setMobileOpen(false)} userName={userName} />
          </div>
        </div>
      )}
    </>
  );
}
