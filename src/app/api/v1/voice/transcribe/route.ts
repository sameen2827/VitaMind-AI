import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { decideFeatureAccess } from "@/application/commercial/entitlements";
import { prismaEntitlements } from "@/server/services/commercial.service";
import { commercialProviders, ProviderDisabledError } from "@/server/providers/commercial";

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const AUDIO_TYPES = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"]);

export const POST = withApiRoute(
  { rateLimit: { feature: "voice-transcribe", limit: 20, windowMs: 60_000 } },
  async ({ request, userId }) => {
    const access = await decideFeatureAccess(prismaEntitlements, userId, "voiceCoach");
    if (!access.allowed) throw new ApiRouteError(403, "FORBIDDEN", "Voice transcription is unavailable.");
    const declaredLength = Number(request.headers.get("content-length") ?? 0);
    if (declaredLength > MAX_AUDIO_BYTES + 32_000) {
      throw new ApiRouteError(413, "BAD_REQUEST", "Audio is too large.");
    }
    const form = await request.formData();
    const audio = form.get("audio");
    if (!(audio instanceof File) || audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
      throw new ApiRouteError(400, "VALIDATION_ERROR", "A recording up to 5 MB is required.");
    }
    const contentType = audio.type.split(";")[0];
    if (!AUDIO_TYPES.has(contentType)) {
      throw new ApiRouteError(400, "VALIDATION_ERROR", "Unsupported recording type.");
    }
    try {
      const result = await commercialProviders.speech.transcribe(
        new Uint8Array(await audio.arrayBuffer()),
        contentType,
      );
      return {
        transcript: result.transcript,
        confidence: result.confidence,
        provenance: { provider: result.provider },
        requiresReview: true,
      };
    } catch (error) {
      if (error instanceof ProviderDisabledError) {
        throw new ApiRouteError(503, "SERVICE_UNAVAILABLE", `${error.message} Use the text fallback.`);
      }
      throw error;
    }
  },
);
