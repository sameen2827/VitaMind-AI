import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { assertSameOrigin, ApiRouteError, withApiRoute } from "@/lib/api/route";
import { issueDeletionConfirmation } from "@/lib/privacy/lifecycle";

export const POST = withApiRoute(
  {
    schema: z.object({ password: z.string().min(8).max(128), confirmation: z.literal("DELETE") }),
    rateLimit: { feature: "account-delete-request", limit: 3, windowMs: 60 * 60_000 },
  },
  async ({ request, userId }, data) => {
    assertSameOrigin(request);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    if (!user?.passwordHash || !(await bcrypt.compare(data.password, user.passwordHash))) {
      throw new ApiRouteError(403, "FORBIDDEN", "Re-authentication failed.");
    }
    const confirmation = issueDeletionConfirmation();
    await prisma.accountDeletionConfirmation.create({
      data: { userId, tokenHash: confirmation.tokenHash, expiresAt: confirmation.expiresAt },
    });
    return {
      status: "confirmation_required",
      confirmationToken: confirmation.token,
      expiresAt: confirmation.expiresAt.toISOString(),
    };
  },
);
