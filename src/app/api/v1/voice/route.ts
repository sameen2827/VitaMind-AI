import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { voiceTranscriptionSchema } from "@/lib/contracts/commercial-social";
import { decideFeatureAccess, consumeFeature } from "@/application/commercial/entitlements";
import { voiceSafety } from "@/application/commercial/safety";
import { prismaEntitlements } from "@/server/services/commercial.service";
import { prisma } from "@/lib/db/prisma";
import { commercialProviders } from "@/server/providers/commercial";

export const POST = withApiRoute(
  {
    schema: voiceTranscriptionSchema,
    maxBodyBytes: 12 * 1024,
    rateLimit: { feature: "voice-coach", limit: 20, windowMs: 60_000 },
  },
  async ({ userId }, data) => {
    const access = await decideFeatureAccess(prismaEntitlements, userId, "voiceCoach");
    if (!access.allowed) throw new ApiRouteError(403, "FORBIDDEN", "Voice coach is unavailable.");
    if (data.emotionOptIn) {
      const emotionAccess = await decideFeatureAccess(prismaEntitlements, userId, "voiceEmotion");
      if (!emotionAccess.allowed) {
        throw new ApiRouteError(403, "FORBIDDEN", "Voice emotion estimation is unavailable.");
      }
    }
    const safety = voiceSafety(data.transcript);
    const conversation = data.conversationId
      ? await prisma.voiceConversation.findFirst({ where: { id: data.conversationId, userId } })
      : await prisma.voiceConversation.create({
          data: {
            userId,
            title: data.transcript.slice(0, 80),
            emotionOptIn: data.emotionOptIn,
            consentVersion: data.emotionOptIn ? "voice-emotion-v1" : null,
          },
        });
    if (!conversation) throw new ApiRouteError(404, "NOT_FOUND", "Conversation not found.");
    await prisma.voiceMessage.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: data.transcript,
        transcriptReviewed: true,
        safetyOutcome: safety.crisis ? "CRISIS" : "CLEAR",
        emotionEstimate: data.emotionOptIn
          ? { label: "uncertain", confidence: 0, disclaimer: "Not a diagnosis; no emotion provider configured." }
          : undefined,
      },
    });
    if (safety.crisis) {
      await prisma.voiceMessage.create({
        data: {
          conversationId: conversation.id,
          role: "assistant",
          content: safety.response!,
          transcriptReviewed: true,
          safetyOutcome: "CRISIS_RESPONSE",
        },
      });
      return { conversationId: conversation.id, text: safety.response, audio: null, crisis: true };
    }
    await consumeFeature(prismaEntitlements, userId, "voiceCoach");
    const text = "Your reviewed transcript was saved. Voice AI is configured separately; you can continue with the text coach.";
    const audio = await commercialProviders.speech.synthesize(text);
    await prisma.voiceMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: text,
        transcriptReviewed: true,
        safetyOutcome: "CLEAR",
      },
    });
    return {
      conversationId: conversation.id,
      text,
      audio: audio ? Buffer.from(audio.audio).toString("base64") : null,
      audioContentType: audio?.contentType ?? null,
      crisis: false,
    };
  },
);
