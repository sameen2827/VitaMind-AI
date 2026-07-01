import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { generateSymptomResponse } from "@/server/services/ai.service";

const schema = z.object({
  step: z.number().min(1).max(3),
  userInput: z.string().min(1).max(4000),
  sessionId: z.string().optional(),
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

    let sessionId = parsed.data.sessionId;
    if (!sessionId) {
      const symptomSession = await prisma.symptomSession.create({
        data: {
          userId: session.user.id,
          disclaimerAcceptedAt: new Date(),
        },
      });
      sessionId = symptomSession.id;
    }

    const result = await generateSymptomResponse(
      session.user.id,
      sessionId,
      parsed.data.step,
      parsed.data.userInput,
    );

    return NextResponse.json({ ...result, sessionId });
  } catch (err) {
    console.error("[ai/symptom]", err);
    return NextResponse.json(
      { error: "Symptom checker is temporarily unavailable. Please try again." },
      { status: 500 },
    );
  }
}
