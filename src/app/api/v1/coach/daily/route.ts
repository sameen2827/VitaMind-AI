import { z } from "zod";
import { assertSameOrigin, withApiRoute } from "@/lib/api/route";
import {
  enqueueDailyBrief,
  getDailyBrief,
  runCoachJob,
} from "@/server/services/coach-generation.service";

const queueSchema = z.object({
  mode: z.enum(["queue", "generate"]).default("queue"),
});

export const GET = withApiRoute(
  {
    rateLimit: { feature: "daily-coach-status", limit: 60, windowMs: 60_000 },
    errorMessage: "Daily brief status could not be loaded.",
  },
  async (context) => ({ brief: await getDailyBrief(context.userId) }),
);

export const POST = withApiRoute(
  {
    schema: queueSchema,
    maxBodyBytes: 1024,
    rateLimit: { feature: "daily-coach-queue", limit: 6, windowMs: 60 * 60_000 },
    errorMessage: "Daily brief could not be queued.",
  },
  async (context, data) => {
    assertSameOrigin(context.request);
    const queued = await enqueueDailyBrief(context.userId);
    if (data.mode === "generate") await runCoachJob(queued.job.id);
    return {
      brief: await getDailyBrief(context.userId),
      jobId: queued.job.id,
    };
  },
);
