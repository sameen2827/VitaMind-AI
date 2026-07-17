import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { ReportsList } from "@/components/reports/reports-list";
import { getReports } from "@/application/queries/read-models";
import { listWeeklyReflections } from "@/server/services/coach-generation.service";
export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const session = await auth();
  const userId = session!.user!.id;
  const [reports, reflections] = await Promise.all([
    safeDbQuery("reports", () => getReports(userId, 20), []),
    safeDbQuery("weekly-reflections", () => listWeeklyReflections(userId, 20), []),
  ]);
  return (
    <ReportsList
      reports={reports.map((r) => ({
        ...r,
        weekStart: r.weekStart.toISOString(),
      }))}
      reflections={reflections.map((reflection) => ({
        id: reflection.id,
        weekStart: reflection.weekStart.toISOString(),
        status: reflection.status,
        content: reflection.content as {
          progress?: string;
          improvements?: string[];
          declines?: string[];
          recommendations?: string[];
          predictions?: { statement?: string; confidence?: number; nonDiagnostic?: boolean };
          disclaimer?: string;
        } | null,
        confidence: reflection.confidence,
        lastError: reflection.lastError,
        artifactId: reflection.artifactId,
      }))}
    />
  );
}
