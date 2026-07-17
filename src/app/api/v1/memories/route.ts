import { z } from "zod";
import {
  ApiRouteError,
  assertSameOrigin,
  withApiRoute,
} from "@/lib/api/route";
import {
  aiMemoryService,
  MemoryNotFoundError,
} from "@/application/use-cases/ai-memory";

const mutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("correct"),
    id: z.string().min(1).max(128),
    content: z.string().trim().min(1).max(500),
  }),
  z.object({
    action: z.literal("pin"),
    id: z.string().min(1).max(128),
    pinned: z.boolean(),
  }),
  z.object({
    action: z.literal("delete"),
    id: z.string().min(1).max(128),
  }),
]);

export const GET = withApiRoute({}, async (context) => {
  const url = new URL(context.request.url);
  const limit = Number(url.searchParams.get("limit") ?? 30);
  return aiMemoryService.list(context.userId, {
    limit: Number.isFinite(limit) ? limit : 30,
    afterId: url.searchParams.get("after") ?? undefined,
  });
});

export const POST = withApiRoute(
  {
    schema: mutationSchema,
    maxBodyBytes: 4 * 1024,
    rateLimit: { feature: "memory-controls", limit: 60, windowMs: 60_000 },
    errorMessage: "Could not update this memory.",
  },
  async (context, input) => {
    assertSameOrigin(context.request);
    try {
      if (input.action === "correct") {
        await aiMemoryService.correct(context.userId, input.id, input.content);
      } else if (input.action === "pin") {
        await aiMemoryService.setPinned(context.userId, input.id, input.pinned);
      } else {
        await aiMemoryService.delete(context.userId, input.id);
      }
      return { success: true };
    } catch (error) {
      if (error instanceof MemoryNotFoundError) {
        throw new ApiRouteError(404, "NOT_FOUND", error.message);
      }
      throw error;
    }
  },
);
