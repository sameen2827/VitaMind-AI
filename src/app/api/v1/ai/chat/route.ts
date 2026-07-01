import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { z } from "zod";
import { generateCoachResponse } from "@/server/services/ai.service";

const schema = z.object({
  message: z.string().min(1).max(4000),
  conversationId: z.string().optional(),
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

    const result = await generateCoachResponse(
      session.user.id,
      parsed.data.message,
      parsed.data.conversationId,
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error("[ai/chat]", err);
    return NextResponse.json(
      { error: "Could not generate a response. Please try again in a moment." },
      { status: 500 },
    );
  }
}
