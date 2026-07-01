import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { z } from "zod";
import { generateExercisePlan } from "@/server/services/ai.service";
import type { ExercisePlanType } from "@prisma/client";

const schema = z.object({
  goal: z.string().min(1),
  planType: z.enum([
    "STANDARD", "HOME", "GYM", "FAT_LOSS", "MUSCLE_GAIN",
    "STRETCHING", "YOGA", "MEDITATION", "BREATHING",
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
      return NextResponse.json({ error: "Goal required" }, { status: 400 });
    }

    const plan = await generateExercisePlan(
      session.user.id,
      parsed.data.goal,
      (parsed.data.planType ?? "STANDARD") as ExercisePlanType,
    );

    return NextResponse.json({ plan });
  } catch (err) {
    console.error("[ai/exercise-plan]", err);
    return NextResponse.json(
      { error: "Could not generate your exercise plan. Please try again." },
      { status: 500 },
    );
  }
}
