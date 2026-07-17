import { prisma } from "@/lib/db/prisma";

export async function runRetentionJobs(now = new Date()) {
  const webhookCutoff = new Date(now.getTime() - 30 * 86_400_000);
  const syncCutoff = new Date(now.getTime() - 90 * 86_400_000);
  const tokenCutoff = new Date(now.getTime() - 24 * 60 * 60_000);
  const [webhooks, syncAttempts, deletionTokens] = await prisma.$transaction([
    prisma.connectorWebhookEvent.deleteMany({ where: { OR: [{ expiresAt: { lte: now } }, { receivedAt: { lt: webhookCutoff } }] } }),
    prisma.connectorSyncAttempt.deleteMany({ where: { startedAt: { lt: syncCutoff } } }),
    prisma.accountDeletionConfirmation.deleteMany({ where: { OR: [{ expiresAt: { lte: now } }, { createdAt: { lt: tokenCutoff } }] } }),
  ]);
  return {
    webhooks: webhooks.count,
    syncAttempts: syncAttempts.count,
    deletionTokens: deletionTokens.count,
  };
}

if (process.argv[1]?.includes("retention-jobs")) {
  runRetentionJobs()
    .then((result) => {
      console.info(JSON.stringify({ event: "retention_completed", ...result }));
    })
    .finally(() => prisma.$disconnect());
}
