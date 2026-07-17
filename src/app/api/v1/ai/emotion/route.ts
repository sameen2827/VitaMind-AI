import { z } from "zod";
import { withApiRoute } from "@/lib/api/route";
import { EMOTION_CONSENT_VERSION } from "@/lib/safety/consent";
import { runEmotionAnalysis } from "@/application/use-cases/ai";

const schema = z.object({
  text: z.string().min(3).max(4000),
  consentVersion: z.literal(EMOTION_CONSENT_VERSION),
});

export const POST = withApiRoute(
  {
    schema,
    maxBodyBytes: 8 * 1024,
    rateLimit: { feature: "ai-emotion", limit: 20, windowMs: 60_000 },
    invalidMessage: "Please describe how you feel and accept the current consent.",
    errorMessage: "Could not analyze emotions. Please try again.",
  },
  (context, data) => runEmotionAnalysis(context, data.text),
);
