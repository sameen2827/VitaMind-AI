import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";
import { ReportsList } from "@/components/reports/reports-list";
export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const session = await auth();
  const reports = await safeDbQuery(
    "reports",
    () =>
      prisma.weeklyReport.findMany({
        where: { userId: session!.user!.id },
        orderBy: { weekStart: "desc" },
        take: 20,
      }),
    [],
  );
  return (
    <ReportsList
      reports={reports.map((r) => ({
        ...r,
        weekStart: r.weekStart.toISOString(),
      }))}
    />
  );
}
