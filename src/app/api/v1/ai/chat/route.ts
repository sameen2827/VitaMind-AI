import { z } from "zod";
import { withApiRoute } from "@/lib/api/route";
import { runCoach } from "@/application/use-cases/ai";

const schema = z.object({
  message: z.string().min(1).max(4000),
  conversationId: z.string().nullish(),
});

export const POST = withApiRoute(
  {
    schema,
    maxBodyBytes: 8 * 1024,
    rateLimit: { feature: "ai-chat", limit: 30, windowMs: 60_000 },
    errorMessage: "Could not generate a response. Please try again in a moment.",
  },
  (context, data) =>
    runCoach(context, data.message, data.conversationId ?? undefined),
);
