import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { adminActionSchema } from "@/lib/contracts/commercial-social";
import {
  assertAdminPermission,
  permissionForAdminAction,
  redactUserForSupport,
  safeUsageSummary,
} from "@/application/commercial/billing-admin";
import { prisma } from "@/lib/db/prisma";
import { getFeatureFlags } from "@/application/commercial/entitlements";

async function authorize(userId: string, permission: Parameters<typeof assertAdminPermission>[1]) {
  if (!getFeatureFlags().adminConsole) {
    throw new ApiRouteError(404, "NOT_FOUND", "Administrative console is disabled.");
  }
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  try {
    assertAdminPermission(current?.role ?? "", permission);
  } catch {
    throw new ApiRouteError(403, "FORBIDDEN", "Administrative permission denied.");
  }
}

export const GET = withApiRoute(
  { rateLimit: { feature: "admin-read", limit: 120, windowMs: 60_000 } },
  async ({ userId }) => {
    await authorize(userId, "health.read");
    const [users, openReports, openFeedback, usage, recentAudit] = await Promise.all([
      prisma.user.findMany({
        take: 50,
        orderBy: { createdAt: "desc" },
        select: { id: true, email: true, name: true, role: true, createdAt: true },
      }),
      prisma.socialReport.count({ where: { status: "OPEN" } }),
      prisma.feedback.count({ where: { status: "OPEN" } }),
      prisma.aiUsageRecord.findMany({
        where: { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } },
        select: { feature: true, totalTokens: true, status: true },
      }),
      prisma.auditLog.findMany({
        take: 100,
        orderBy: { createdAt: "desc" },
        select: { id: true, userId: true, action: true, createdAt: true },
      }),
    ]);
    return {
      health: { database: "reachable", generatedAt: new Date().toISOString() },
      users: users.map(redactUserForSupport),
      moderation: { openReports },
      feedback: { openCount: openFeedback, contentWithheld: true },
      usage: safeUsageSummary(usage),
      audit: recentAudit,
      privacy: "Wellness journals, mood notes, transcripts, and message content are excluded.",
    };
  },
);

export const POST = withApiRoute(
  {
    schema: adminActionSchema,
    maxBodyBytes: 8 * 1024,
    rateLimit: { feature: "admin-write", limit: 20, windowMs: 60_000 },
  },
  async ({ userId }, data) => {
    await authorize(userId, permissionForAdminAction(data.action));
    if (data.action === "announcement.publish") {
      const announcement = await prisma.announcement.create({
        data: { title: data.title, body: data.body, publishedBy: userId },
      });
      await prisma.auditLog.create({
        data: { userId, action: "announcement.publish", metadata: { announcementId: announcement.id } },
      });
      return announcement;
    }
    return prisma.$transaction(async (tx) => {
      const report = await tx.socialReport.update({
        where: { id: data.reportId },
        data: {
          status: "RESOLVED",
          resolvedAt: new Date(),
          resolution: { outcome: data.resolution, note: data.note },
        },
      });
      if (data.resolution === "CONTENT_REMOVED" && report.targetType === "POST") {
        await tx.socialPost.updateMany({
          where: { id: report.targetId },
          data: { moderationStatus: "REMOVED" },
        });
      }
      await tx.auditLog.create({
        data: {
          userId,
          action: "moderation.resolve",
          metadata: { reportId: report.id, resolution: data.resolution },
        },
      });
      return { resolved: true };
    });
  },
);
