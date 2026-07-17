"use client";

import { useState } from "react";
import { FileText, Download, Loader2, Calendar, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

interface Report {
  id: string;
  weekStart: string;
  period: "WEEKLY" | "MONTHLY";
  summary: string | null;
  insights: string[];
  recommendations: string[];
  status: string;
}

interface Reflection {
  id: string;
  weekStart: string;
  status: "QUEUED" | "GENERATING" | "READY" | "FAILED";
  content: {
    progress?: string;
    improvements?: string[];
    declines?: string[];
    recommendations?: string[];
    predictions?: { statement?: string; confidence?: number; nonDiagnostic?: boolean };
    disclaimer?: string;
  } | null;
  confidence: number;
  lastError: string | null;
  artifactId: string | null;
}

export function ReportsList({
  reports: initial,
  reflections: initialReflections,
}: {
  reports: Report[];
  reflections: Reflection[];
}) {
  const [reports, setReports] = useState(initial);
  const [reflections, setReflections] = useState(initialReflections);
  const [loading, setLoading] = useState<string | null>(null);

  async function generate(period: "WEEKLY" | "MONTHLY") {
    setLoading(period);
    try {
      const res = await fetch("/api/v1/reports/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period }),
      });
      const data = await res.json();
      if (data.report) {
        setReports((prev) => [data.report, ...prev.filter((r) => r.id !== data.report.id)]);
      }
    } finally {
      setLoading(null);
    }
  }

  async function refreshReflections() {
    const response = await fetch("/api/v1/coach/weekly");
    if (!response.ok) return;
    const data = await response.json();
    setReflections(data.reflections);
  }

  async function generateReflection() {
    setLoading("REFLECTION");
    try {
      const response = await fetch("/api/v1/coach/weekly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "generate" }),
      });
      if (response.ok) await refreshReflections();
    } finally {
      setLoading(null);
    }
  }

  async function retryReflection(id: string) {
    setLoading(id);
    try {
      await fetch(`/api/v1/coach/weekly/${id}/retry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ processNow: true }),
      });
      await refreshReflections();
    } finally {
      setLoading(null);
    }
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <FileText className="size-6 text-primary" />
            Wellness Reports
          </h2>
          <p className="text-sm text-muted-foreground">AI-generated weekly and monthly summaries</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={generateReflection} disabled={!!loading}>
            {loading === "REFLECTION" ? <Loader2 className="animate-spin" /> : "Weekly reflection"}
          </Button>
          <Button variant="outline" onClick={() => generate("WEEKLY")} disabled={!!loading}>
            {loading === "WEEKLY" ? <Loader2 className="animate-spin" /> : "Legacy weekly"}
          </Button>
          <Button variant="outline" onClick={() => generate("MONTHLY")} disabled={!!loading}>
            {loading === "MONTHLY" ? <Loader2 className="animate-spin" /> : "Monthly report"}
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {reflections.map((reflection) => (
          <GlassCard key={reflection.id} className="p-6" glow>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Badge>WEEKLY REFLECTION</Badge>
                  <Badge variant="outline">{reflection.status}</Badge>
                  <span className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Calendar className="size-3" />
                    {format(new Date(reflection.weekStart), "MMM d, yyyy")}
                  </span>
                </div>
                {reflection.status === "READY" && reflection.content ? (
                  <>
                    <p className="mt-3 text-sm leading-relaxed">{reflection.content.progress}</p>
                    <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                      {reflection.content.improvements?.map((item) => <li key={item}>• {item}</li>)}
                      {reflection.content.declines?.map((item) => <li key={item}>• {item}</li>)}
                    </ul>
                    {reflection.content.predictions?.statement && (
                      <p className="mt-3 text-xs text-muted-foreground">
                        Projection ({Math.round((reflection.content.predictions.confidence ?? 0) * 100)}% confidence):{" "}
                        {reflection.content.predictions.statement}
                      </p>
                    )}
                    <p className="mt-2 text-[11px] text-muted-foreground">{reflection.content.disclaimer}</p>
                  </>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    {reflection.status === "FAILED"
                      ? "Generation failed. Retry is idempotent and will not duplicate the reflection."
                      : "The reflection is queued or currently generating."}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                {reflection.status === "FAILED" && (
                  <Button variant="outline" size="sm" onClick={() => retryReflection(reflection.id)} disabled={!!loading}>
                    {loading === reflection.id ? <Loader2 className="animate-spin" /> : <RefreshCw className="size-4" />}
                    Retry
                  </Button>
                )}
                {reflection.status === "READY" && reflection.artifactId && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={`/api/v1/coach/weekly/${reflection.id}/pdf`} download>
                      <Download className="size-4" /> PDF
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

      <h3 className="text-sm font-semibold text-muted-foreground">Previous report format</h3>
      <div className="space-y-4">
        {reports.length === 0 && (
          <GlassCard className="p-12 text-center text-muted-foreground">
            No reports yet. Generate your first wellness summary.
          </GlassCard>
        )}
        {reports.map((report) => (
          <GlassCard key={report.id} className="p-6" glow>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant={report.period === "WEEKLY" ? "secondary" : "default"}>
                    {report.period}
                  </Badge>
                  <span className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Calendar className="size-3" />
                    {format(new Date(report.weekStart), "MMM d, yyyy")}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed">{report.summary}</p>
              </div>
              {report.status === "READY" && (
                <Button variant="outline" size="sm" asChild>
                  <a href={`/api/v1/reports/${report.id}/pdf`} download>
                    <Download className="size-4" /> PDF
                  </a>
                </Button>
              )}
            </div>
            {report.insights.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase text-muted-foreground">Insights</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {report.insights.map((i, idx) => (
                    <li key={idx}>• {i}</li>
                  ))}
                </ul>
              </div>
            )}
          </GlassCard>
        ))}
      </div>
    </PageTransition>
  );
}
