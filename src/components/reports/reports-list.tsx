"use client";

import { useState } from "react";
import { FileText, Download, Loader2, Calendar } from "lucide-react";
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

export function ReportsList({ reports: initial }: { reports: Report[] }) {
  const [reports, setReports] = useState(initial);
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
          <Button variant="outline" onClick={() => generate("WEEKLY")} disabled={!!loading}>
            {loading === "WEEKLY" ? <Loader2 className="animate-spin" /> : "Weekly report"}
          </Button>
          <Button onClick={() => generate("MONTHLY")} disabled={!!loading}>
            {loading === "MONTHLY" ? <Loader2 className="animate-spin" /> : "Monthly report"}
          </Button>
        </div>
      </div>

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
