import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { assertSameOrigin, withApiRoute } from "@/lib/api/route";

const mutationSchema = z.object({
  idempotencyKey: z.uuid(),
  kind: z.enum(["water", "weight", "mood", "sleep"]),
  occurredAt: z.iso.datetime(),
  payload: z.record(z.string(), z.unknown()),
});

export const POST = withApiRoute(
  {
    schema: mutationSchema,
    rateLimit: { feature: "offline-tracker-sync", limit: 100, windowMs: 60_000 },
  },
  async ({ request, userId }, data) => {
    assertSameOrigin(request);
    const existing = await prisma.offlineMutationReceipt.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: data.idempotencyKey } },
    });
    if (existing) return { status: "duplicate", resourceId: existing.resourceId };
    try {
      const resourceId = await prisma.$transaction(async (transaction) => {
        let resource: { id: string };
        if (data.kind === "water") {
          const payload = z.object({ amountMl: z.number().int().min(50).max(5000) }).parse(data.payload);
          resource = await transaction.waterLog.create({ data: { userId, amountMl: payload.amountMl, loggedAt: new Date(data.occurredAt) }, select: { id: true } });
        } else if (data.kind === "weight") {
          const payload = z.object({ weightKg: z.number().min(20).max(500), bodyFatPct: z.number().min(0).max(100).optional() }).parse(data.payload);
          resource = await transaction.weightLog.create({ data: { userId, ...payload, loggedAt: new Date(data.occurredAt) }, select: { id: true } });
        } else if (data.kind === "mood") {
          const payload = z.object({ mood: z.enum(["GREAT", "GOOD", "NEUTRAL", "LOW", "VERY_LOW"]), energy: z.number().int().min(1).max(5), stress: z.number().int().min(1).max(5) }).parse(data.payload);
          resource = await transaction.moodLog.create({ data: { userId, ...payload, loggedAt: new Date(data.occurredAt) }, select: { id: true } });
        } else {
          const payload = z.object({ bedTime: z.iso.datetime(), wakeTime: z.iso.datetime(), quality: z.number().int().min(1).max(5) }).parse(data.payload);
          resource = await transaction.sleepLog.create({ data: { userId, bedTime: new Date(payload.bedTime), wakeTime: new Date(payload.wakeTime), quality: payload.quality, loggedAt: new Date(data.occurredAt) }, select: { id: true } });
        }
        await transaction.offlineMutationReceipt.create({
          data: { userId, idempotencyKey: data.idempotencyKey, kind: data.kind, resourceId: resource.id },
        });
        return resource.id;
      });
      return { status: "applied", resourceId };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return { status: "duplicate" };
      }
      throw error;
    }
  },
);
