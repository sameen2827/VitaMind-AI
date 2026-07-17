import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { assertSameOrigin, withApiRoute } from "@/lib/api/route";
import { wellnessFeatureFlags } from "@/lib/feature-flags";

const subscriptionSchema = z.object({
  endpoint: z.url().max(2048),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(16).max(512),
    auth: z.string().min(8).max(256),
  }),
});

export const POST = withApiRoute(
  { schema: subscriptionSchema, rateLimit: { feature: "push-subscribe", limit: 10, windowMs: 60_000 } },
  async ({ request, userId }, data) => {
    assertSameOrigin(request);
    if (!wellnessFeatureFlags().pushNotifications) {
      return Response.json({ status: "disabled" }, { status: 404 });
    }
    await prisma.pushSubscription.upsert({
      where: { endpoint: data.endpoint },
      update: {
        userId,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
        expiresAt: data.expirationTime ? new Date(data.expirationTime) : null,
        revokedAt: null,
      },
      create: {
        userId,
        endpoint: data.endpoint,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
        expiresAt: data.expirationTime ? new Date(data.expirationTime) : null,
      },
    });
    return { status: "subscribed" };
  },
);

export const DELETE = withApiRoute(
  { schema: z.object({ endpoint: z.url().max(2048) }) },
  async ({ request, userId }, data) => {
    assertSameOrigin(request);
    await prisma.pushSubscription.updateMany({
      where: { userId, endpoint: data.endpoint, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { status: "revoked" };
  },
);
