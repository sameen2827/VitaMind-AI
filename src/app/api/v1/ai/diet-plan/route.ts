import { z } from "zod";
import type { DietPlanType } from "@prisma/client";
import { withApiRoute } from "@/lib/api/route";
import { runDietPlanner } from "@/application/use-cases/ai";

const schema = z.object({
  preferences: z.string().max(4000).optional(),
  planType: z.enum([
    "STANDARD", "PAKISTANI", "VEGETARIAN", "WEIGHT_LOSS", "MUSCLE_GAIN", "SEVEN_DAY",
  ]).default("STANDARD"),
});

export const POST = withApiRoute(
  {
    schema,
    maxBodyBytes: 8 * 1024,
    rateLimit: { feature: "ai-diet-plan", limit: 10, windowMs: 60_000 },
    errorMessage: "Could not generate your meal plan. Please try again.",
  },
  async (context, data) => {
    const plan = await runDietPlanner(
      context,
      data.preferences ?? "",
      (data.planType ?? "STANDARD") as DietPlanType,
    );
    return { plan };
  }
);
