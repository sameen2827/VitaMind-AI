import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { z } from "zod";
import { generateReport } from "@/server/services/report.service";
import type { ReportPeriod } from "@prisma/client";

const schema = z.object({
  period: z.enum(["WEEKLY", "MONTHLY"]).default("WEEKLY"),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  const period = (parsed.data?.period ?? "WEEKLY") as ReportPeriod;

  const report = await generateReport(session.user.id, period);
  return NextResponse.json({ report });
}
