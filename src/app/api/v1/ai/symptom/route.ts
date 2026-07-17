import { z } from "zod";
import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { SYMPTOM_CONSENT_VERSION } from "@/lib/safety/consent";
import {
  OwnedResourceNotFoundError,
  runSymptomCheck,
} from "@/application/use-cases/ai";

const schema = z.object({
  step: z.number().min(1).max(3),
  userInput: z.string().trim().min(3).max(4000),
  sessionId: z.string().nullish(),
  consentVersion: z.literal(SYMPTOM_CONSENT_VERSION),
});

export const POST = withApiRoute(
  {
    schema,
    maxBodyBytes: 8 * 1024,
    rateLimit: { feature: "ai-symptom", limit: 20, windowMs: 60_000 },
    invalidMessage: "Please provide at least 3 characters and accept the current consent before continuing.",
    errorMessage: "Symptom checker is temporarily unavailable. Please try again.",
  },
  async (context, data) => {
    try {
      return await runSymptomCheck(context, {
        sessionId: data.sessionId ?? undefined,
        step: data.step,
        userInput: data.userInput,
        consentVersion: data.consentVersion,
      });
    } catch (error) {
      if (error instanceof OwnedResourceNotFoundError) {
        throw new ApiRouteError(
          404,
          "NOT_FOUND",
          "This symptom check has expired. Please start again.",
        );
      }
      throw error;
    }
  }
);
