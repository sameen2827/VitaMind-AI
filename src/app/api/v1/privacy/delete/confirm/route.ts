import { createHash } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { assertSameOrigin, ApiRouteError, withApiRoute } from "@/lib/api/route";
import { verifyDeletionConfirmation } from "@/lib/privacy/lifecycle";

export const POST = withApiRoute(
  {
    schema: z.object({ confirmationToken: z.string().min(32).max(256) }),
    rateLimit: { feature: "account-delete-confirm", limit: 5, windowMs: 60 * 60_000 },
  },
  async ({ request, userId }, data) => {
    assertSameOrigin(request);
    const tokenHash = createHash("sha256").update(data.confirmationToken).digest("hex");
    const confirmation = await prisma.accountDeletionConfirmation.findUnique({ where: { tokenHash } });
    if (
      !confirmation ||
      confirmation.userId !== userId ||
      confirmation.usedAt ||
      !verifyDeletionConfirmation(data.confirmationToken, confirmation.tokenHash, confirmation.expiresAt)
    ) {
      throw new ApiRouteError(403, "FORBIDDEN", "Deletion confirmation is invalid or expired.");
    }
    const subjectHash = createHash("sha256")
      .update(`${process.env.AUTH_SECRET ?? "development"}\0${userId}`)
      .digest("hex");
    await prisma.$transaction(async (transaction) => {
      await transaction.accountDeletionConfirmation.update({
        where: { id: confirmation.id },
        data: { usedAt: new Date() },
      });
      await transaction.accountDeletionTombstone.create({
        data: { subjectHash, deletionReason: "user_requested", auditVersion: "1" },
      });
      await transaction.user.delete({ where: { id: userId } });
    });
    return { status: "deleted" };
  },
);
