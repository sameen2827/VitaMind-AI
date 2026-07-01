import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { z } from "zod";
import { generateDietPlan } from "@/server/services/ai.service";
import type { DietPlanType } from "@prisma/client";

const schema = z.object({
  preferences: z.string().optional(),
  planType: z.enum([
    "STANDARD", "PAKISTANI", "VEGETARIAN", "WEIGHT_LOSS", "MUSCLE_GAIN", "SEVEN_DAY",
  ]).default("STANDARD"),
});

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const plan = await generateDietPlan(
      session.user.id,
      parsed.data.preferences ?? "",
      (parsed.data.planType ?? "STANDARD") as DietPlanType,
    );

    return NextResponse.json({ plan });
  } catch (err) {
    console.error("[ai/diet-plan]", err);
    return NextResponse.json(
      { error: "Could not generate your meal plan. Please try again." },
      { status: 500 },
    );
  }
}
