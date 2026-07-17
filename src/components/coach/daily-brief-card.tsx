"use client";

import { useState } from "react";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { GlassCard } from "@/components/shared/glass-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { DailyBriefContent } from "@/domain/coach-generation";

export interface DailyBriefView {
  id: string;
  status: "QUEUED" | "GENERATING" | "READY" | "FAILED";
  content: DailyBriefContent | null;
  fallbackUsed: boolean;
  localDate: string;
  lastError: string | null;
}

export function DailyBriefCard({ initialBrief }: { initialBrief: DailyBriefView | null }) {
  const [brief, setBrief] = useState(initialBrief);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    try {
      const retry = brief?.status === "FAILED";
      const response = await fetch(
        retry ? `/api/v1/coach/daily/${brief.id}/retry` : "/api/v1/coach/daily",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(retry ? { processNow: true } : { mode: "generate" }),
        },
      );
      if (!response.ok) return;
      if (retry) {
        const statusResponse = await fetch("/api/v1/coach/daily");
        const status = await statusResponse.json();
        setBrief(status.brief);
      } else {
        const data = await response.json();
        setBrief(data.brief);
      }
    } finally {
      setLoading(false);
    }
  }

  const content = brief?.content;
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="section-title flex items-center gap-2">
            <Sparkles className="size-5 text-primary" />
            Today&apos;s Coach Brief
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Personalized from your validated snapshot, plans, goals, and preferences.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {brief && <Badge variant={brief.status === "READY" ? "secondary" : "outline"}>{brief.status}</Badge>}
          {(!brief || brief.status === "FAILED") && (
            <Button size="sm" onClick={generate} disabled={loading}>
              {loading ? <Loader2 className="animate-spin" /> : <RefreshCw className="size-4" />}
              {brief?.status === "FAILED" ? "Retry" : "Generate"}
            </Button>
          )}
        </div>
      </div>

      <GlassCard className="p-6" glow gradient>
        {!brief && (
          <p className="text-sm text-muted-foreground">
            Generate today&apos;s brief when you are ready.
          </p>
        )}
        {brief && brief.status !== "READY" && (
          <p className="text-sm text-muted-foreground">
            {brief.status === "FAILED"
              ? "Generation failed. You can safely retry without creating a duplicate."
              : "Your brief is being prepared."}
          </p>
        )}
        {brief?.status === "READY" && content && (
          <div className="space-y-5">
            <div>
              <p className="text-lg font-semibold">{content.motivation}</p>
              <p className="mt-2 text-sm text-muted-foreground">{content.summary}</p>
              {brief.fallbackUsed && (
                <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                  Baseline guidance is shown because validated data was limited.
                </p>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(["meal", "exercise", "hydration", "stress", "sleep", "challenge"] as const).map((key) => (
                <div key={key} className="rounded-xl border border-border/50 bg-background/40 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">{key}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{content[key]}</p>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">{content.disclaimer}</p>
          </div>
        )}
      </GlassCard>
    </section>
  );
}
