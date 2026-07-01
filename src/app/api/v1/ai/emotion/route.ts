import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { z } from "zod";
import { analyzeEmotion } from "@/server/services/ai.service";
import { detectEmotionFallback } from "@/lib/wellness/stress-guidelines";
import { isDbConnectionError } from "@/lib/db/connection";

const schema = z.object({
  text: z.string().min(3).max(4000),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please describe how you feel (at least 3 characters)." },
      { status: 400 },
    );
  }

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const analysis = await analyzeEmotion(session.user.id, parsed.data.text);
    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("[ai/emotion]", err);
    if (isDbConnectionError(err)) {
      return NextResponse.json({
        analysis: detectEmotionFallback(parsed.data.text),
        offline: true,
      });
    }
    return NextResponse.json(
      { error: "Could not analyze emotions. Please try again." },
      { status: 500 },
    );
  }
}
