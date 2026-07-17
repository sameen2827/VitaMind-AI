import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import { normalizeMemoryContent, type MemoryRecord } from "@/domain/ai-memory";
import type {
  AiMemoryRepository,
  MemoryContextInputs,
} from "@/application/ports/ai-memory-repository";

type PrismaMemory = {
  id: string;
  userId: string;
  category: MemoryRecord["category"];
  key: string;
  content: string;
  normalizedContent: string;
  confidence: number;
  pinned: boolean;
  expiresAt: Date | null;
  deletedAt: Date | null;
  updatedAt: Date;
  sources?: Array<{ sourceType: MemoryRecord["sourceType"] }>;
};

function toMemory(record: PrismaMemory): MemoryRecord {
  return {
    id: record.id,
    userId: record.userId,
    category: record.category,
    key: record.key,
    content: record.content,
    normalizedContent: record.normalizedContent,
    confidence: record.confidence,
    pinned: record.pinned,
    expiresAt: record.expiresAt,
    deletedAt: record.deletedAt,
    updatedAt: record.updatedAt,
    sourceType: record.sources?.[0]?.sourceType,
  };
}

export class PrismaAiMemoryRepository implements AiMemoryRepository {
  async list(userId: string) {
    const records = await prisma.aiMemory.findMany({
      where: { userId, deletedAt: null },
      include: { sources: { orderBy: { createdAt: "desc" }, take: 1 } },
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }, { id: "asc" }],
    });
    return records.map((record) => toMemory(record as PrismaMemory));
  }

  async getOwned(userId: string, memoryId: string) {
    const record = await prisma.aiMemory.findFirst({
      where: { id: memoryId, userId, deletedAt: null },
      include: { sources: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    return record ? toMemory(record as PrismaMemory) : null;
  }

  async saveExtracted(
    userId: string,
    memory: Parameters<AiMemoryRepository["saveExtracted"]>[1],
    source: Parameters<AiMemoryRepository["saveExtracted"]>[2],
    embedding: Parameters<AiMemoryRepository["saveExtracted"]>[3],
  ) {
    const existing = await prisma.aiMemory.findFirst({
      where: {
        userId,
        category: memory.category,
        key: memory.key,
        deletedAt: null,
      },
      orderBy: [{ pinned: "desc" }, { confidence: "desc" }, { updatedAt: "desc" }],
    });
    const sourceData: Prisma.AiMemorySourceCreateWithoutMemoryInput = {
      sourceType: source.type,
      sourceId: source.sourceId,
      excerpt: source.excerpt?.slice(0, 1_000),
      provenance: source.provenance as Prisma.InputJsonValue | undefined,
    };
    const record = existing
      ? await prisma.aiMemory.update({
          where: { id: existing.id },
          data: {
            ...(existing.pinned || existing.confidence > memory.confidence
              ? {}
              : {
                  content: memory.content,
                  normalizedContent: memory.normalizedContent,
                  confidence: memory.confidence,
                }),
            lastConfirmedAt: new Date(),
            sources: { create: sourceData },
          },
          include: { sources: { orderBy: { createdAt: "desc" }, take: 1 } },
        })
      : await prisma.aiMemory.create({
          data: {
            userId,
            ...memory,
            provenance: { extraction: "deterministic-v1" },
            embeddingProvider: embedding.provider,
            embeddingModel: embedding.model,
            embeddingDimensions: embedding.dimensions,
            embeddingReference: embedding.reference,
            lastConfirmedAt: new Date(),
            sources: { create: sourceData },
          },
          include: { sources: { orderBy: { createdAt: "desc" }, take: 1 } },
        });
    return toMemory(record as PrismaMemory);
  }

  async correctOwned(userId: string, memoryId: string, content: string) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.aiMemory.updateMany({
        where: { id: memoryId, userId, deletedAt: null },
        data: {
          content,
          normalizedContent: normalizeMemoryContent(content),
          confidence: 1,
          lastConfirmedAt: new Date(),
          provenance: { correctedByUser: true },
        },
      });
      if (!updated.count) return false;
      await tx.aiMemorySource.create({
        data: {
          memoryId,
          sourceType: "USER_CORRECTION",
          excerpt: content,
          provenance: { explicitUserControl: true },
        },
      });
      return true;
    });
  }

  async setPinnedOwned(userId: string, memoryId: string, pinned: boolean) {
    const result = await prisma.aiMemory.updateMany({
      where: { id: memoryId, userId, deletedAt: null },
      data: { pinned },
    });
    return result.count === 1;
  }

  async deleteOwned(userId: string, memoryId: string) {
    const result = await prisma.aiMemory.updateMany({
      where: { id: memoryId, userId, deletedAt: null },
      data: { deletedAt: new Date(), pinned: false },
    });
    return result.count === 1;
  }

  async deleteManyOwned(userId: string, memoryIds: string[]) {
    if (!memoryIds.length) return 0;
    const result = await prisma.aiMemory.updateMany({
      where: { id: { in: memoryIds }, userId, deletedAt: null, pinned: false },
      data: { deletedAt: new Date() },
    });
    return result.count;
  }

  async getContextInputs(userId: string): Promise<MemoryContextInputs> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [profile, preferences, sleep, mood, weight, water, summaries, memories] =
      await Promise.all([
        prisma.profile.findUnique({ where: { userId } }),
        prisma.userPreferences.findUnique({ where: { userId } }),
        prisma.sleepLog.findFirst({ where: { userId }, orderBy: { loggedAt: "desc" } }),
        prisma.moodLog.findFirst({ where: { userId }, orderBy: { loggedAt: "desc" } }),
        prisma.weightLog.findFirst({ where: { userId }, orderBy: { loggedAt: "desc" } }),
        prisma.waterLog.aggregate({
          where: { userId, loggedAt: { gte: today } },
          _sum: { amountMl: true },
        }),
        prisma.conversationSummary.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: { summary: true, createdAt: true },
        }),
        this.list(userId),
      ]);
    return {
      profile: profile
        ? {
            healthGoals: profile.healthGoals,
            activityLevel: profile.activityLevel,
            dietaryRestrictions: preferences?.dietaryRestrictions ?? [],
          }
        : null,
      recentMetrics: {
        sleepQuality: sleep?.quality,
        mood: mood?.mood,
        stress: mood?.stress,
        weightKg: weight?.weightKg,
        waterMlToday: water._sum.amountMl ?? 0,
      },
      summaries,
      memories,
    };
  }

  async getConversationSummaryState(userId: string, conversationId: string) {
    const conversation = await prisma.aiConversation.findFirst({
      where: { id: conversationId, userId },
      select: {
        _count: { select: { messages: true } },
        summaries: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { messageCount: true },
        },
      },
    });
    return conversation
      ? {
          totalMessages: conversation._count.messages,
          summarizedMessages: conversation.summaries[0]?.messageCount ?? 0,
        }
      : null;
  }

  async createConversationSummary(
    input: Parameters<AiMemoryRepository["createConversationSummary"]>[0],
  ) {
    await prisma.conversationSummary.create({
      data: {
        userId: input.userId,
        conversationId: input.conversationId,
        summary: input.summary,
        messageCount: input.messageCount,
        fromMessageCreatedAt: input.fromMessageCreatedAt,
        throughMessageCreatedAt: input.throughMessageCreatedAt,
        provenance: { summarizer: "deterministic-v1" },
      },
    });
  }
}

export const aiMemoryRepository = new PrismaAiMemoryRepository();
