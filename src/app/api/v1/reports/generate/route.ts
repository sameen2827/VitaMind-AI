import { z } from "zod";
import { generateReport } from "@/server/services/report.service";
import type { ReportPeriod } from "@prisma/client";
import { withApiRoute } from "@/lib/api/route";

const schema = z.object({
  period: z.enum(["WEEKLY", "MONTHLY"]).default("WEEKLY"),
});

export const POST = withApiRoute(
  {
    schema,
    maxBodyBytes: 2 * 1024,
    rateLimit: { feature: "report-generation", limit: 3, windowMs: 60 * 60_000 },
    errorMessage: "Report generation failed. Please try again.",
  },
  async (context, data) => {
    const report = await generateReport(
      context.userId,
      (data.period ?? "WEEKLY") as ReportPeriod,
    );
    return { report };
  },
);
