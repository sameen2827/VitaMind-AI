import { z } from "zod";
import { assertSameOrigin, withApiRoute } from "@/lib/api/route";
import { runPendingCoachJobs } from "@/server/services/coach-generation.service";

export const POST = withApiRoute(
  {
    schema: z.object({ limit: z.number().int().min(1).max(10).default(2) }),
    maxBodyBytes: 1024,
    rateLimit: { feature: "coach-job-run", limit: 10, windowMs: 60_000 },
    errorMessage: "Coach jobs could not be processed.",
  },
  async (context, data) => {
    assertSameOrigin(context.request);
    return { processed: await runPendingCoachJobs(data.limit, context.userId) };
  },
);
