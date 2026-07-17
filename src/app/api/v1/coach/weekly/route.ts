import { z } from "zod";
import { assertSameOrigin, withApiRoute } from "@/lib/api/route";
import {
  enqueueWeeklyReflection,
  listWeeklyReflections,
  runCoachJob,
} from "@/server/services/coach-generation.service";

const queueSchema = z.object({
  mode: z.enum(["queue", "generate"]).default("queue"),
});

export const GET = withApiRoute(
  {
    rateLimit: { feature: "weekly-reflection-status", limit: 60, windowMs: 60_000 },
    errorMessage: "Weekly reflections could not be loaded.",
  },
  async (context) => ({
    reflections: await listWeeklyReflections(context.userId),
  }),
);

export const POST = withApiRoute(
  {
    schema: queueSchema,
    maxBodyBytes: 1024,
    rateLimit: { feature: "weekly-reflection-queue", limit: 4, windowMs: 60 * 60_000 },
    errorMessage: "Weekly reflection could not be queued.",
  },
  async (context, data) => {
    assertSameOrigin(context.request);
    const queued = await enqueueWeeklyReflection(context.userId);
    if (data.mode === "generate") await runCoachJob(queued.job.id);
    const reflection = (await listWeeklyReflections(context.userId, 1))[0] ?? queued.reflection;
    return { reflection, jobId: queued.job.id };
  },
);
