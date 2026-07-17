import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { OutboxRepository } from "@/domain/repositories";

export class PrismaOutboxRepository implements OutboxRepository {
  async enqueue(input: Parameters<OutboxRepository["enqueue"]>[0]) {
    await prisma.outboxEvent.upsert({
      where: { idempotencyKey: input.idempotencyKey },
      create: { ...input, payload: input.payload as Prisma.InputJsonValue },
      update: {},
    });
  }

  async claim(limit: number, workerId: string, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const candidates = await tx.outboxEvent.findMany({
        where: { status: "PENDING", availableAt: { lte: now } },
        orderBy: { occurredAt: "asc" },
        take: limit,
      });
      if (candidates.length === 0) return [];
      const ids = candidates.map((event) => event.id);
      await tx.outboxEvent.updateMany({
        where: { id: { in: ids }, status: "PENDING" },
        data: {
          status: "PROCESSING",
          lockedAt: now,
          lockedBy: workerId,
          attempts: { increment: 1 },
        },
      });
      const claimed = await tx.outboxEvent.findMany({
        where: { id: { in: ids }, status: "PROCESSING", lockedBy: workerId },
      });
      return claimed.map((event) => ({
        id: event.id,
        type: event.type,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
        payload: event.payload,
        attempts: event.attempts,
        occurredAt: event.occurredAt,
      }));
    });
  }

  async markProcessed(eventId: string) {
    await prisma.outboxEvent.update({
      where: { id: eventId },
      data: {
        status: "PROCESSED",
        processedAt: new Date(),
        lockedAt: null,
        lockedBy: null,
        lastError: null,
      },
    });
  }

  async markFailed(eventId: string, error: string, nextAttemptAt: Date) {
    await prisma.outboxEvent.update({
      where: { id: eventId },
      data: {
        status: "PENDING",
        availableAt: nextAttemptAt,
        lockedAt: null,
        lockedBy: null,
        lastError: error.slice(0, 4000),
      },
    });
  }
}

export const outboxRepository = new PrismaOutboxRepository();
