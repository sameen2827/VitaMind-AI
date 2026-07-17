import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { socialActionSchema } from "@/lib/contracts/commercial-social";
import { decideFeatureAccess } from "@/application/commercial/entitlements";
import { canViewSocialContent } from "@/application/commercial/safety";
import { prismaEntitlements } from "@/server/services/commercial.service";
import { commercialProviders } from "@/server/providers/commercial";
import { prisma } from "@/lib/db/prisma";

export const GET = withApiRoute(
  { rateLimit: { feature: "social-feed", limit: 60, windowMs: 60_000 } },
  async ({ userId }) => {
    const access = await decideFeatureAccess(prismaEntitlements, userId, "social");
    if (!access.allowed) throw new ApiRouteError(403, "FORBIDDEN", "Social features are unavailable.");
    const [posts, follows, blocks] = await Promise.all([
      prisma.socialPost.findMany({
        where: { moderationStatus: "VISIBLE" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true, userId: true, body: true, visibility: true, shareType: true,
          sharedReferenceId: true, moderationStatus: true, createdAt: true,
          user: { select: { socialProfile: { select: { handle: true, displayName: true } } } },
        },
      }),
      prisma.socialFollow.findMany({ where: { followerId: userId }, select: { followingId: true } }),
      prisma.socialBlock.findMany({
        where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
        select: { blockerId: true, blockedId: true },
      }),
    ]);
    const following = new Set(follows.map((follow) => follow.followingId));
    const blocked = new Set(blocks.flatMap((block) => [block.blockerId, block.blockedId]));
    return {
      posts: posts.filter((post) => canViewSocialContent({
        viewerId: userId,
        ownerId: post.userId,
        visibility: post.visibility as "PUBLIC" | "FOLLOWERS" | "PRIVATE",
        viewerFollowsOwner: following.has(post.userId),
        eitherBlocked: blocked.has(post.userId),
        moderationStatus: post.moderationStatus as "VISIBLE",
      })),
    };
  },
);

export const POST = withApiRoute(
  {
    schema: socialActionSchema,
    maxBodyBytes: 8 * 1024,
    rateLimit: { feature: "social-write", limit: 20, windowMs: 60_000 },
  },
  async ({ userId }, data) => {
    const access = await decideFeatureAccess(prismaEntitlements, userId, "social");
    if (!access.allowed) throw new ApiRouteError(403, "FORBIDDEN", "Social features are unavailable.");
    if (data.action === "profile") {
      return prisma.$transaction(async (tx) => {
        const profile = await tx.socialProfile.upsert({
          where: { userId },
          create: {
            userId,
            handle: data.profile.handle,
            displayName: data.profile.displayName,
            bio: data.profile.bio,
            visibility: data.profile.visibility,
            leaderboardOptIn: data.profile.leaderboardOptIn,
            sharedAchievements: data.profile.sharedAchievements,
          },
          update: {
            handle: data.profile.handle,
            displayName: data.profile.displayName,
            bio: data.profile.bio,
            visibility: data.profile.visibility,
            leaderboardOptIn: data.profile.leaderboardOptIn,
            sharedAchievements: data.profile.sharedAchievements,
          },
        });
        await tx.consentRecord.create({
          data: { userId, type: "SOCIAL_PROFILE", version: data.profile.consentVersion },
        });
        return profile;
      });
    }
    if ("userId" in data && data.userId === userId) {
      throw new ApiRouteError(400, "BAD_REQUEST", "You cannot perform this action on yourself.");
    }
    if (data.action === "follow") {
      const blocked = await prisma.socialBlock.findFirst({
        where: { OR: [
          { blockerId: userId, blockedId: data.userId },
          { blockerId: data.userId, blockedId: userId },
        ] },
      });
      if (blocked) throw new ApiRouteError(403, "FORBIDDEN", "Follow is unavailable.");
      return prisma.socialFollow.upsert({
        where: { followerId_followingId: { followerId: userId, followingId: data.userId } },
        create: { followerId: userId, followingId: data.userId },
        update: {},
      });
    }
    if (data.action === "unfollow") {
      await prisma.socialFollow.deleteMany({ where: { followerId: userId, followingId: data.userId } });
      return { removed: true };
    }
    if (data.action === "block") {
      return prisma.$transaction(async (tx) => {
        await tx.socialFollow.deleteMany({
          where: { OR: [
            { followerId: userId, followingId: data.userId },
            { followerId: data.userId, followingId: userId },
          ] },
        });
        return tx.socialBlock.upsert({
          where: { blockerId_blockedId: { blockerId: userId, blockedId: data.userId } },
          create: { blockerId: userId, blockedId: data.userId },
          update: {},
        });
      });
    }
    if (data.action === "unblock") {
      await prisma.socialBlock.deleteMany({ where: { blockerId: userId, blockedId: data.userId } });
      return { removed: true };
    }
    if (data.action === "report") {
      return prisma.socialReport.create({ data: { reporterId: userId, ...data.report } });
    }
    const moderation = await commercialProviders.moderation.moderate({ text: data.post.body });
    return prisma.socialPost.create({
      data: {
        userId,
        ...data.post,
        moderationStatus: moderation.allowed ? "VISIBLE" : "REJECTED",
        moderation,
      },
      select: { id: true, moderationStatus: true, createdAt: true },
    });
  },
);
