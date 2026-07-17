import {
  chooseConflictWinner,
  extractWellnessMemories,
  paginateMemories,
  rankMemories,
  selectPrunableMemoryIds,
  shouldSummarizeConversation,
  summarizeMessages,
  type MemoryRecord,
} from "@/domain/ai-memory";
import type { AiMemoryRepository } from "@/application/ports/ai-memory-repository";
import { aiMemoryRepository } from "@/infrastructure/prisma/ai-memory-repository";
import {
  localEmbeddingProvider,
  type LocalDeterministicEmbeddingProvider,
} from "@/server/providers/local-embedding";

export class MemoryNotFoundError extends Error {}

export class AiMemoryApplicationService {
  constructor(
    private readonly repository: AiMemoryRepository,
    private readonly embeddings: LocalDeterministicEmbeddingProvider,
  ) {}

  async list(userId: string, input: { limit?: number; afterId?: string } = {}) {
    const memories = await this.repository.list(userId);
    return paginateMemories(memories, {
      limit: Math.min(100, Math.max(1, input.limit ?? 30)),
      afterId: input.afterId,
    });
  }

  async correct(userId: string, memoryId: string, content: string) {
    const corrected = await this.repository.correctOwned(userId, memoryId, content.trim());
    if (!corrected) throw new MemoryNotFoundError("Memory not found");
  }

  async setPinned(userId: string, memoryId: string, pinned: boolean) {
    const updated = await this.repository.setPinnedOwned(userId, memoryId, pinned);
    if (!updated) throw new MemoryNotFoundError("Memory not found");
  }

  async delete(userId: string, memoryId: string) {
    const deleted = await this.repository.deleteOwned(userId, memoryId);
    if (!deleted) throw new MemoryNotFoundError("Memory not found");
  }

  async ingestConversationTurn(input: {
    userId: string;
    conversationId: string;
    userMessage: string;
    messages: Array<{ role: string; content: string; createdAt: Date }>;
  }) {
    const extracted = extractWellnessMemories(input.userMessage);
    await Promise.all(
      extracted.map((memory, index) =>
        this.repository.saveExtracted(
          input.userId,
          memory,
          {
            type: "USER_STATEMENT",
            sourceId: input.conversationId,
            excerpt: input.userMessage,
            provenance: { messageRole: "user" },
          },
          this.embeddings.metadata(
            `conversation:${input.conversationId}:memory:${index}`,
          ),
        ),
      ),
    );

    const state = await this.repository.getConversationSummaryState(
      input.userId,
      input.conversationId,
    );
    if (
      state &&
      shouldSummarizeConversation(state.totalMessages, state.summarizedMessages)
    ) {
      await this.repository.createConversationSummary({
        userId: input.userId,
        conversationId: input.conversationId,
        summary: summarizeMessages(input.messages),
        messageCount: state.totalMessages,
        fromMessageCreatedAt: input.messages[0]?.createdAt,
        throughMessageCreatedAt: input.messages.at(-1)?.createdAt,
      });
    }

    await this.prune(input.userId);
  }

  async prune(userId: string, now = new Date()) {
    const memories = await this.repository.list(userId);
    const ids = selectPrunableMemoryIds(memories, now);
    return this.repository.deleteManyOwned(userId, ids);
  }

  async retrieveForCoach(userId: string, query: string) {
    const input = await this.repository.getContextInputs(userId);
    const grouped = new Map<string, MemoryRecord[]>();
    for (const memory of input.memories) {
      const key = `${memory.category}:${memory.key}`;
      grouped.set(key, [...(grouped.get(key) ?? []), memory]);
    }
    const resolved = Array.from(grouped.values())
      .map(chooseConflictWinner)
      .filter((memory): memory is MemoryRecord => Boolean(memory));
    const relevant = rankMemories(resolved, query);
    const queryTerms = new Set(
      query.toLocaleLowerCase().split(/\W+/).filter((term) => term.length > 3),
    );
    const matchesQuery = (value: string) =>
      value
        .toLocaleLowerCase()
        .split(/\W+/)
        .some((term) => queryTerms.has(term));
    const asksAbout = (...topics: string[]) =>
      topics.some((topic) => query.toLocaleLowerCase().includes(topic));

    const profile = input.profile
      ? [
          input.profile.healthGoals.some(matchesQuery)
            ? `Relevant goals: ${input.profile.healthGoals.filter(matchesQuery).slice(0, 3).join(", ")}`
            : "",
          input.profile.activityLevel &&
          asksAbout("exercise", "activity", "movement", "workout")
            ? `Activity preference: ${input.profile.activityLevel}`
            : "",
          input.profile.dietaryRestrictions.length &&
          asksAbout("food", "diet", "meal", "nutrition")
            ? `Dietary preferences: ${input.profile.dietaryRestrictions.slice(0, 5).join(", ")}`
            : "",
        ].filter(Boolean)
      : [];
    const metrics = [
      input.recentMetrics.sleepQuality !== undefined && asksAbout("sleep", "rest")
        ? `Latest sleep quality (self-tracked, 1-5): ${input.recentMetrics.sleepQuality}`
        : "",
      input.recentMetrics.mood && asksAbout("mood", "stress", "emotion")
        ? `Latest self-tracked mood: ${input.recentMetrics.mood.toLocaleLowerCase()}`
        : "",
      input.recentMetrics.waterMlToday !== undefined &&
      asksAbout("water", "hydrat")
        ? `Water logged today: ${input.recentMetrics.waterMlToday} ml`
        : "",
    ].filter(Boolean);

    return [
      "Use only context that directly helps answer the current request. Treat it as user-provided, possibly outdated, and never infer a diagnosis. Do not reveal storage details or unrelated private context.",
      ...profile,
      ...metrics,
      ...input.summaries
        .filter((item) => matchesQuery(item.summary))
        .slice(0, 2)
        .map((item) => `Earlier coaching context: ${item.summary.slice(0, 500)}`),
      ...relevant.map(
        (memory) => `${memory.category.toLocaleLowerCase().replaceAll("_", " ")}: ${memory.content}`,
      ),
    ].join("\n");
  }

  async exportForUser(userId: string) {
    const memories = await this.repository.list(userId);
    return {
      schemaVersion: "1.0",
      exportedAt: new Date().toISOString(),
      memories: memories.map((memory) => ({
        id: memory.id,
        category: memory.category,
        key: memory.key,
        content: memory.content,
        confidence: memory.confidence,
        pinned: memory.pinned,
        expiresAt: memory.expiresAt?.toISOString() ?? null,
        updatedAt: memory.updatedAt.toISOString(),
        sourceType: memory.sourceType ?? null,
      })),
    };
  }
}

export const aiMemoryService = new AiMemoryApplicationService(
  aiMemoryRepository,
  localEmbeddingProvider,
);
