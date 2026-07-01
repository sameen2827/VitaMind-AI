"use client";

import Link from "next/link";
import { Activity, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";

export function MarketingHeader() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <header className="glass sticky top-0 z-50 border-b">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold">
          <Activity className="size-6 text-primary" />
          <span className="hidden sm:inline">VitaMind AI</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
          <Link href="/features" className="text-muted-foreground transition hover:text-foreground">
            Features
          </Link>
          <Link href="/pricing" className="text-muted-foreground transition hover:text-foreground">
            Pricing
          </Link>
          <Link href="/about" className="text-muted-foreground transition hover:text-foreground">
            About
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            {resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
          <Button variant="ghost" size="sm" className="hidden sm:flex" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
          <Button size="sm" className="rounded-xl" asChild>
            <Link href="/register">Get started</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
