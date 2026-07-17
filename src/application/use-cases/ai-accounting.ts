import { recordAiUsage } from "@/server/services/ai-usage.service";
import { recordAuditEvent } from "@/server/services/security.service";
import type { SafetyClassification } from "@/lib/safety/classifier";

type AiRequestContext = {
  requestId: string;
  userId: string;
  startedAt: number;
};

export async function recordAiSuccess(
  context: AiRequestContext,
  feature: string,
  metadata: {
    provider?: string;
    model?: string;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    cachedTokens?: number;
    conversationId?: string;
    promptVersionId?: string;
    inputCharacters?: number;
    outputCharacters?: number;
    finishReason?: string;
  } = {},
) {
  await recordAiUsage({
    requestId: context.requestId,
    userId: context.userId,
    feature,
    status: "success",
    latencyMs: Date.now() - context.startedAt,
    ...metadata,
  });
}

export async function recordAiSafetyBlock(
  context: AiRequestContext,
  feature: string,
  safety: SafetyClassification,
) {
  await Promise.all([
    recordAuditEvent({
      userId: context.userId,
      action: "SAFETY_INTERVENTION",
      requestId: context.requestId,
      feature,
      safety,
    }),
    recordAiUsage({
      requestId: context.requestId,
      userId: context.userId,
      feature,
      status: "blocked",
      latencyMs: Date.now() - context.startedAt,
    }),
  ]);
}
