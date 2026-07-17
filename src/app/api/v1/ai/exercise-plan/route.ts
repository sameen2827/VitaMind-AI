import { z } from "zod";
import type { ExercisePlanType } from "@prisma/client";
import { withApiRoute } from "@/lib/api/route";
import { runExercisePlanner } from "@/application/use-cases/ai";

const schema = z.object({
  goal: z.string().min(1).max(4000),
  planType: z.enum([
    "STANDARD", "HOME", "GYM", "FAT_LOSS", "MUSCLE_GAIN",
    "STRETCHING", "YOGA", "MEDITATION", "BREATHING",
  ]).default("STANDARD"),
});

export const POST = withApiRoute(
  {
    schema,
    maxBodyBytes: 8 * 1024,
    rateLimit: { feature: "ai-exercise-plan", limit: 10, windowMs: 60_000 },
    invalidMessage: "Goal required",
    errorMessage: "Could not generate your exercise plan. Please try again.",
  },
  async (context, data) => {
    const plan = await runExercisePlanner(
      context,
      data.goal,
      (data.planType ?? "STANDARD") as ExercisePlanType,
    );
    return { plan };
  }
);
