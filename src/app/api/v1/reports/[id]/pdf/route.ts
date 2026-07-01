import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { getReportPdfBytes } from "@/server/services/report.service";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const pdf = await getReportPdfBytes(id, session.user.id);
  if (!pdf) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="vitamind-report-${id}.pdf"`,
    },
  });
}
