import { z } from "zod";
import { ApiRouteError, assertSameOrigin, withApiRoute } from "@/lib/api/route";
import {
  retryCoachGeneration,
  runCoachJob,
} from "@/server/services/coach-generation.service";

export const POST = withApiRoute(
  {
    schema: z.object({ processNow: z.boolean().default(false) }),
    maxBodyBytes: 1024,
    rateLimit: { feature: "coach-generation-retry", limit: 6, windowMs: 60 * 60_000 },
    errorMessage: "Generation retry failed.",
  },
  async (context, data) => {
    assertSameOrigin(context.request);
    const match = /\/coach\/(daily|weekly)\/([^/]+)\/retry\/?$/.exec(
      new URL(context.request.url).pathname,
    );
    if (!match) throw new ApiRouteError(400, "BAD_REQUEST", "Invalid retry target.");
    const result = await retryCoachGeneration(
      context.userId,
      match[1] as "daily" | "weekly",
      decodeURIComponent(match[2]),
    );
    if (!result) throw new ApiRouteError(404, "NOT_FOUND", "Generation not found.");
    if (data.processNow && result.jobId) await runCoachJob(result.jobId);
    return { target: result.target };
  },
);
