import { describe, expect, it } from "vitest";
import type { AiMemoryRepository } from "@/application/ports/ai-memory-repository";
import type { MemoryRecord } from "@/domain/ai-memory";
import { LocalDeterministicEmbeddingProvider } from "@/server/providers/local-embedding";
import {
  AiMemoryApplicationService,
  MemoryNotFoundError,
} from "./ai-memory";

function record(id: string, userId: string): MemoryRecord {
  return {
    id,
    userId,
    category: "GOAL",
    key: "goal",
    content: "walk daily",
    normalizedContent: "walk daily",
    confidence: 0.8,
    pinned: false,
    expiresAt: null,
    deletedAt: null,
    updatedAt: new Date("2026-07-17T00:00:00Z"),
  };
}

class FakeMemoryRepository implements AiMemoryRepository {
  records = [record("owned", "user-1"), record("other", "user-2")];

  async list(userId: string) {
    return this.records.filter((item) => item.userId === userId && !item.deletedAt);
  }
  async getOwned(userId: string, memoryId: string) {
    return this.records.find((item) => item.id === memoryId && item.userId === userId) ?? null;
  }
  async saveExtracted() {
    return this.records[0]!;
  }
  async correctOwned(userId: string, memoryId: string, content: string) {
    const item = await this.getOwned(userId, memoryId);
    if (!item) return false;
    item.content = content;
    item.confidence = 1;
    return true;
  }
  async setPinnedOwned(userId: string, memoryId: string, pinned: boolean) {
    const item = await this.getOwned(userId, memoryId);
    if (!item) return false;
    item.pinned = pinned;
    return true;
  }
  async deleteOwned(userId: string, memoryId: string) {
    const item = await this.getOwned(userId, memoryId);
    if (!item) return false;
    item.deletedAt = new Date();
    return true;
  }
  async deleteManyOwned(userId: string, memoryIds: string[]) {
    let count = 0;
    for (const item of this.records) {
      if (item.userId === userId && memoryIds.includes(item.id) && !item.pinned) {
        item.deletedAt = new Date();
        count += 1;
      }
    }
    return count;
  }
  async getContextInputs(userId: string) {
    return {
      profile: null,
      recentMetrics: {},
      summaries: [],
      memories: await this.list(userId),
    };
  }
  async getConversationSummaryState() {
    return null;
  }
  async createConversationSummary() {}
}

describe("AI memory ownership and controls", () => {
  it("allows the owner to correct, pin, unpin, and delete", async () => {
    const repository = new FakeMemoryRepository();
    const service = new AiMemoryApplicationService(
      repository,
      new LocalDeterministicEmbeddingProvider(),
    );
    await service.correct("user-1", "owned", "walk each morning");
    await service.setPinned("user-1", "owned", true);
    expect(repository.records[0]).toMatchObject({
      content: "walk each morning",
      confidence: 1,
      pinned: true,
    });
    await service.setPinned("user-1", "owned", false);
    await service.delete("user-1", "owned");
    expect((await service.list("user-1")).items).toEqual([]);
  });

  it("does not reveal whether another user's memory exists", async () => {
    const service = new AiMemoryApplicationService(
      new FakeMemoryRepository(),
      new LocalDeterministicEmbeddingProvider(),
    );
    await expect(service.correct("user-1", "other", "changed")).rejects.toBeInstanceOf(
      MemoryNotFoundError,
    );
    await expect(service.setPinned("user-1", "other", true)).rejects.toBeInstanceOf(
      MemoryNotFoundError,
    );
    await expect(service.delete("user-1", "other")).rejects.toBeInstanceOf(
      MemoryNotFoundError,
    );
  });
});
