import type {
  AiMemorySourceType,
  ExtractedMemory,
  MemoryRecord,
} from "@/domain/ai-memory";
import type { EmbeddingMetadata } from "@/server/providers/local-embedding";

export type MemorySourceInput = {
  type: AiMemorySourceType;
  sourceId?: string;
  excerpt?: string;
  provenance?: Record<string, unknown>;
};

export type MemoryContextInputs = {
  profile: {
    healthGoals: string[];
    activityLevel: string | null;
    dietaryRestrictions: string[];
  } | null;
  recentMetrics: {
    sleepQuality?: number;
    mood?: string;
    stress?: number;
    weightKg?: number;
    waterMlToday?: number;
  };
  summaries: Array<{ summary: string; createdAt: Date }>;
  memories: MemoryRecord[];
};

export interface AiMemoryRepository {
  list(userId: string): Promise<MemoryRecord[]>;
  getOwned(userId: string, memoryId: string): Promise<MemoryRecord | null>;
  saveExtracted(
    userId: string,
    memory: ExtractedMemory,
    source: MemorySourceInput,
    embedding: EmbeddingMetadata,
  ): Promise<MemoryRecord>;
  correctOwned(userId: string, memoryId: string, content: string): Promise<boolean>;
  setPinnedOwned(userId: string, memoryId: string, pinned: boolean): Promise<boolean>;
  deleteOwned(userId: string, memoryId: string): Promise<boolean>;
  deleteManyOwned(userId: string, memoryIds: string[]): Promise<number>;
  getContextInputs(userId: string): Promise<MemoryContextInputs>;
  getConversationSummaryState(
    userId: string,
    conversationId: string,
  ): Promise<{ totalMessages: number; summarizedMessages: number } | null>;
  createConversationSummary(input: {
    userId: string;
    conversationId: string;
    summary: string;
    messageCount: number;
    fromMessageCreatedAt?: Date;
    throughMessageCreatedAt?: Date;
  }): Promise<void>;
}
