import type { DietPlanType, ExercisePlanType } from "@prisma/client";
import { detectEmotionFallback } from "@/lib/wellness/stress-guidelines";
import { isDbConnectionError } from "@/lib/db/connection";
import {
  analyzeEmotion,
  generateCoachResponse,
  generateDietPlan,
  generateExercisePlan,
  generateSymptomResponse,
} from "@/server/services/ai.service";
import { recordAiUsage } from "@/server/services/ai-usage.service";
import { evaluateAiSafety } from "./ai-safety";
import { recordAiSafetyBlock, recordAiSuccess } from "./ai-accounting";
import {
  assertSymptomSessionOwnership,
  startSymptomSession,
} from "./account-commands";

export type AiUseCaseContext = {
  requestId: string;
  userId: string;
  startedAt: number;
};

export class OwnedResourceNotFoundError extends Error {}

export async function runCoach(
  context: AiUseCaseContext,
  message: string,
  conversationId?: string,
) {
  const safety = evaluateAiSafety(message);
  if (!safety.safeToContinue) {
    await recordAiSafetyBlock(context, "coach", safety);
    return {
      content: safety.guidance,
      conversationId: conversationId ?? null,
      emergency: safety.emergency,
      safetyCategory: safety.category,
    };
  }
  const result = await generateCoachResponse(context.userId, message, conversationId);
  const { usage, ...payload } = result;
  await recordAiSuccess(context, "coach", {
    ...usage,
    conversationId: payload.conversationId ?? undefined,
  });
  return payload;
}

export async function runSymptomCheck(
  context: AiUseCaseContext,
  input: { sessionId?: string; step: number; userInput: string; consentVersion: string },
) {
  const safety = evaluateAiSafety(input.userInput);
  if (!safety.safeToContinue) {
    await recordAiSafetyBlock(context, "symptom", safety);
    return {
      content: safety.guidance,
      emergency: safety.emergency,
      safetyCategory: safety.category,
      sessionId: input.sessionId,
    };
  }
  const sessionId =
    input.sessionId ?? (await startSymptomSession(context.userId, input.consentVersion));
  if (
    input.sessionId &&
    !(await assertSymptomSessionOwnership(context.userId, input.sessionId))
  ) {
    throw new OwnedResourceNotFoundError("Symptom session not found");
  }
  const result = await generateSymptomResponse(
    context.userId,
    sessionId,
    input.step,
    input.userInput,
  );
  await recordAiSuccess(context, "symptom");
  return { ...result, sessionId };
}

export async function runEmotionAnalysis(
  context: AiUseCaseContext,
  text: string,
) {
  const safety = evaluateAiSafety(text);
  if (!safety.safeToContinue) {
    const fallback = detectEmotionFallback(text);
    await recordAiSafetyBlock(context, "emotion", safety);
    return {
      analysis: {
        ...fallback,
        primaryEmotion: safety.category === "self_harm_crisis" ? "crisis" : "concerned",
        stressLevel: 10,
        summary: safety.guidance ?? fallback.summary,
        recommendedActions: [
          safety.category === "medical_emergency"
            ? "Contact local emergency services now"
            : "Contact local crisis or emergency support now",
          "Ask a trusted person to stay with you",
        ],
      },
      emergency: safety.emergency,
      safetyCategory: safety.category,
    };
  }
  try {
    const analysis = await analyzeEmotion(context.userId, text);
    await recordAiSuccess(context, "emotion");
    return { analysis };
  } catch (error) {
    if (!isDbConnectionError(error)) throw error;
    await recordAiUsage({
      requestId: context.requestId,
      userId: context.userId,
      feature: "emotion",
      status: "fallback",
      latencyMs: Date.now() - context.startedAt,
    });
    return { analysis: detectEmotionFallback(text), offline: true };
  }
}

export async function runDietPlanner(
  context: AiUseCaseContext,
  preferences: string,
  planType: DietPlanType,
) {
  const plan = await generateDietPlan(context.userId, preferences, planType);
  await recordAiSuccess(context, "diet-plan");
  return plan;
}

export async function runExercisePlanner(
  context: AiUseCaseContext,
  goal: string,
  planType: ExercisePlanType,
) {
  const plan = await generateExercisePlan(context.userId, goal, planType);
  await recordAiSuccess(context, "exercise-plan");
  return plan;
}
