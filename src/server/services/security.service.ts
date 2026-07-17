import { prisma } from "@/lib/db/prisma";
import type { SafetyClassification } from "@/lib/safety/classifier";

export async function recordAuditEvent(input: {
  userId?: string;
  action: string;
  requestId?: string;
  feature?: string;
  safety?: Pick<SafetyClassification, "category" | "matchedRule">;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        metadata: {
          ...(input.requestId ? { requestId: input.requestId } : {}),
          ...(input.feature ? { feature: input.feature } : {}),
          ...(input.safety
            ? {
                safetyCategory: input.safety.category,
                matchedRule: input.safety.matchedRule,
              }
            : {}),
        },
      },
    });
  } catch (error) {
    console.warn("[audit] Best-effort audit write failed", {
      action: input.action,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
