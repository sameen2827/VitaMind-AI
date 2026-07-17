import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { decideFeatureAccess } from "@/application/commercial/entitlements";
import { prismaEntitlements } from "@/server/services/commercial.service";
import { prisma } from "@/lib/db/prisma";

export const GET = withApiRoute(
  { rateLimit: { feature: "leaderboard", limit: 30, windowMs: 60_000 } },
  async ({ userId }) => {
    const [social, leaderboard] = await Promise.all([
      decideFeatureAccess(prismaEntitlements, userId, "social"),
      decideFeatureAccess(prismaEntitlements, userId, "leaderboard"),
    ]);
    if (!social.allowed || !leaderboard.allowed) {
      throw new ApiRouteError(403, "FORBIDDEN", "Leaderboard is unavailable.");
    }
    const [blockedRows, rows] = await Promise.all([
      prisma.socialBlock.findMany({
        where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
        select: { blockerId: true, blockedId: true },
      }),
      prisma.seasonParticipant.findMany({
        where: { user: { socialProfile: { leaderboardOptIn: true } } },
        orderBy: { xp: "desc" },
        take: 100,
        select: {
          userId: true,
          xp: true,
          user: { select: { socialProfile: { select: { handle: true, displayName: true } } } },
        },
      }),
    ]);
    const blocked = new Set(blockedRows.flatMap((row) => [row.blockerId, row.blockedId]));
    return {
      entries: rows
        .filter((row) => !blocked.has(row.userId))
        .map((row, index) => ({
          rank: index + 1,
          xp: row.xp,
          handle: row.user.socialProfile!.handle,
          displayName: row.user.socialProfile!.displayName,
        })),
      privacy: "Only users who explicitly opted in are included.",
    };
  },
);
