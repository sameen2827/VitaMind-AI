import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { createHash } from "node:crypto";
import { format } from "date-fns";
import { prisma } from "@/lib/db/prisma";
import { getGroqClient, GROQ_MODELS } from "@/lib/ai/groq-client";
import type { ReportPeriod } from "@prisma/client";
import { artifactStorage } from "@/infrastructure/providers/artifact-storage";
import { getAnalyticsData } from "./analytics.service";

export async function generateReport(
  userId: string,
  period: ReportPeriod = "WEEKLY",
) {
  const periodStart =
    period === "WEEKLY"
      ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const existing = await prisma.weeklyReport.findFirst({
    where: { userId, weekStart: periodStart, period },
  });
  if (existing?.status === "READY") return existing;

  const report =
    existing ??
    (await prisma.weeklyReport.create({
      data: {
        userId,
        weekStart: periodStart,
        period,
        status: "GENERATING",
      },
    }));

  try {
    const analytics = await getAnalyticsData(
      userId,
      period === "WEEKLY" ? 7 : 30,
    );
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });

    const groq = getGroqClient();
    let summary = "Your wellness journey continues. Keep logging daily habits.";
    let insights: string[] = [];
    let recommendations: string[] = [];

    if (groq) {
      const completion = await groq.chat.completions.create({
        model: GROQ_MODELS.chat,
        messages: [
          {
            role: "system",
            content:
              'Generate wellness report as JSON: { summary, insights: string[], recommendations: string[] }. Educational only, no diagnosis.',
          },
          {
            role: "user",
            content: JSON.stringify({
              period,
              sleepEntries: analytics.sleepLogs.length,
              weightEntries: analytics.weightLogs.length,
              moodEntries: analytics.moodLogs.length,
              goals: user?.profile?.healthGoals,
            }),
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 1500,
      });

      const parsed = JSON.parse(
        completion.choices[0]?.message?.content ?? "{}",
      ) as {
        summary?: string;
        insights?: string[];
        recommendations?: string[];
      };
      summary = parsed.summary ?? summary;
      insights = parsed.insights ?? [];
      recommendations = parsed.recommendations ?? [];
    }

    const pdfBytes = await buildReportPdf({
      userName: user?.name ?? "User",
      period,
      periodStart,
      summary,
      insights,
      recommendations,
    });

    const digest = createHash("sha256").update(pdfBytes).digest("hex");
    const storageKey = `legacy-reports/${userId}/${report.id}/${digest}.pdf`;
    const stored = await artifactStorage.put(storageKey, pdfBytes, "application/pdf");
    const pdfUrl = `artifact:${storageKey}`;

    await prisma.artifactMetadata.upsert({
      where: { storageKey },
      create: {
        userId,
        kind: "LEGACY_REPORT_PDF",
        provider: "local",
        storageKey,
        fileName: `vitamind-report-${report.id}.pdf`,
        contentType: "application/pdf",
        sizeBytes: stored.size ?? pdfBytes.byteLength,
        checksum: digest,
        metadata: { reportId: report.id, period },
      },
      update: {},
    });

    await prisma.reportArtifact.upsert({
      where: { reportId: report.id },
      create: { reportId: report.id, pdfUrl },
      update: { pdfUrl, generatedAt: new Date() },
    });

    return prisma.weeklyReport.update({
      where: { id: report.id },
      data: {
        summary,
        insights,
        recommendations,
        status: "READY",
      },
      include: { artifact: true },
    });
  } catch {
    await prisma.weeklyReport.update({
      where: { id: report.id },
      data: { status: "FAILED" },
    });
    throw new Error("Report generation failed");
  }
}

async function buildReportPdf({
  userName,
  period,
  periodStart,
  summary,
  insights,
  recommendations,
}: {
  userName: string;
  period: ReportPeriod;
  periodStart: Date;
  summary: string;
  insights: string[];
  recommendations: string[];
}) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let y = 800;
  const draw = (text: string, size = 12, useBold = false) => {
    page.drawText(text, {
      x: 50,
      y,
      size,
      font: useBold ? bold : font,
      color: rgb(0.1, 0.1, 0.2),
      maxWidth: 495,
    });
    y -= size + 8;
  };

  draw("VitaMind AI — Wellness Report", 22, true);
  draw(`${period} Report for ${userName}`, 14);
  draw(`Period starting: ${format(periodStart, "MMMM d, yyyy")}`, 11);
  draw("", 8);
  draw("Summary", 14, true);
  draw(summary, 11);
  draw("", 8);
  draw("Key Insights", 14, true);
  insights.forEach((i) => draw(`• ${i}`, 11));
  draw("", 8);
  draw("Recommendations", 14, true);
  recommendations.forEach((r) => draw(`• ${r}`, 11));
  draw("", 16);
  draw(
    "Disclaimer: This report is for educational purposes only and is not medical advice.",
    9,
  );

  return doc.save();
}

export async function getReportPdfBytes(reportId: string, userId: string) {
  const report = await prisma.weeklyReport.findFirst({
    where: { id: reportId, userId },
    include: { artifact: true },
  });
  if (!report?.artifact?.pdfUrl) return null;

  if (report.artifact.pdfUrl.startsWith("artifact:")) {
    return artifactStorage.get(report.artifact.pdfUrl.slice("artifact:".length));
  }
  if (!report.artifact.pdfUrl.startsWith("data:application/pdf;base64,")) {
    return null;
  }
  const base64 = report.artifact.pdfUrl.replace(
    "data:application/pdf;base64,",
    "",
  );
  return Buffer.from(base64, "base64");
}
