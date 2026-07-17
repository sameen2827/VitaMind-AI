import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";

export interface AiUsageInput {
  requestId: string;
  userId?: string;
  feature: string;
  status: "success" | "fallback" | "blocked" | "error";
  provider?: string;
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  cachedTokens?: number;
  latencyMs: number;
  conversationId?: string;
  promptVersionId?: string;
  inputCharacters?: number;
  outputCharacters?: number;
  finishReason?: string;
  errorCode?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAiUsage(input: AiUsageInput) {
  try {
    await prisma.aiUsageRecord.create({
      data: {
        ...input,
        metadata: input.metadata as Prisma.InputJsonValue | undefined,
      } as Prisma.AiUsageRecordUncheckedCreateInput,
    });
  } catch (error) {
    console.warn("[ai-usage] Best-effort usage write failed", {
      requestId: input.requestId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
