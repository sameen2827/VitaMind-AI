import { prisma } from "@/lib/db/prisma";
import { withApiRoute } from "@/lib/api/route";
import { buildStructuredExport } from "@/lib/privacy/lifecycle";

export const GET = withApiRoute({}, async ({ userId }) => {
  const [user, health, ai, connectors, consents, audit] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, emailVerified: true, role: true, createdAt: true, profile: true, preferences: true },
    }),
    Promise.all([
      prisma.sleepLog.findMany({ where: { userId } }),
      prisma.weightLog.findMany({ where: { userId } }),
      prisma.moodLog.findMany({ where: { userId } }),
      prisma.waterLog.findMany({ where: { userId } }),
      prisma.bmiRecord.findMany({ where: { userId } }),
      prisma.wellnessJournal.findMany({ where: { userId } }),
      prisma.bodyCompositionMeasurement.findMany({ where: { userId } }),
    ]),
    Promise.all([
      prisma.aiConversation.findMany({ where: { userId }, include: { messages: true, summaries: true } }),
      prisma.aiMemory.findMany({ where: { userId }, include: { sources: true } }),
      prisma.aiUsageRecord.findMany({ where: { userId } }),
    ]),
    prisma.connectorConnection.findMany({
      where: { userId },
      select: { provider: true, status: true, scopes: true, lastSyncedAt: true, revokedAt: true, imports: true, syncAttempts: true },
    }),
    prisma.consentRecord.findMany({ where: { userId } }),
    prisma.auditLog.findMany({ where: { userId } }),
  ]);
  const output = buildStructuredExport({
    user,
    preferences: user?.preferences ?? null,
    health: {
      sleep: health[0], weight: health[1], mood: health[2], water: health[3],
      bmi: health[4], journals: health[5], bodyComposition: health[6],
    },
    ai: { conversations: ai[0], memories: ai[1], usage: ai[2] },
    connectors,
    consents,
    audit,
  });
  return Response.json(output, {
    headers: {
      "cache-control": "no-store",
      "content-disposition": `attachment; filename="vitamind-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
});
