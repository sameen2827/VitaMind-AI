import { z } from "zod";
import { createHash } from "node:crypto";
import { ApiRouteError, withApiRoute } from "@/lib/api/route";
import { foodEstimateSchema, foodReviewSchema, imageConsentSchema } from "@/lib/contracts/commercial-social";
import { randomObjectKey, retentionDeadline, validateFoodImage } from "@/application/commercial/safety";
import { consumeFeature, decideFeatureAccess } from "@/application/commercial/entitlements";
import { prismaEntitlements } from "@/server/services/commercial.service";
import { commercialProviders, ProviderDisabledError } from "@/server/providers/commercial";
import { prisma } from "@/lib/db/prisma";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("request-upload"),
    consent: imageConsentSchema,
    contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    sizeBytes: z.number().int().positive().max(8 * 1024 * 1024),
  }),
  z.object({
    action: z.literal("analyze-upload"),
    consent: imageConsentSchema,
    key: z.string().min(20).max(300),
    contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  }),
  z.object({ action: z.literal("review-and-save"), review: foodReviewSchema }),
]);

export const POST = withApiRoute(
  {
    schema,
    maxBodyBytes: 32 * 1024,
    rateLimit: { feature: "food-recognition", limit: 15, windowMs: 60_000 },
  },
  async ({ userId }, data) => {
    const access = await decideFeatureAccess(prismaEntitlements, userId, "foodRecognition");
    if (!access.allowed) throw new ApiRouteError(403, "FORBIDDEN", "Food recognition is unavailable.");
    if (data.action === "review-and-save") {
      const recognition = await prisma.foodRecognition.findFirst({
        where: { id: data.review.recognitionId, userId, reviewStatus: "PENDING" },
      });
      if (!recognition) throw new ApiRouteError(404, "NOT_FOUND", "Pending recognition not found.");
      const plan = await prisma.dietPlan.findFirst({
        where: { id: data.review.dietPlanId, userId },
        select: { id: true },
      });
      if (!plan) throw new ApiRouteError(404, "NOT_FOUND", "Diet plan not found.");
      return prisma.$transaction(async (tx) => {
        const meal = await tx.mealEntry.create({
          data: {
            dietPlanId: plan.id,
            dayOfWeek: data.review.dayOfWeek,
            mealType: data.review.mealType,
            description: `${data.review.estimate.name} — ${data.review.estimate.servingDescription}`,
            calories: Math.round(data.review.estimate.calories),
          },
        });
        await tx.foodRecognition.update({
          where: { id: recognition.id },
          data: {
            reviewStatus: "CONFIRMED",
            reviewedEstimate: data.review.estimate,
            reviewedAt: new Date(),
            savedMealId: meal.id,
          },
        });
        return { saved: true, mealId: meal.id };
      });
    }
    if (data.action === "analyze-upload") {
      if (!data.key.startsWith(`private/food/${userId}/`)) {
        throw new ApiRouteError(403, "FORBIDDEN", "Upload ownership could not be verified.");
      }
      try {
        const source = await commercialProviders.uploads.read(data.key);
        const validated = validateFoodImage(source, data.contentType);
        await commercialProviders.uploads.replace(data.key, validated.bytes, validated.mime);
        const moderation = await commercialProviders.moderation.moderate({ image: validated.bytes });
        if (!moderation.allowed) {
          await commercialProviders.uploads.delete(data.key);
          throw new ApiRouteError(400, "BAD_REQUEST", "Image did not pass safety moderation.");
        }
        const estimate = foodEstimateSchema.parse(
          await commercialProviders.vision.estimate(validated.bytes, validated.mime),
        );
        await consumeFeature(prismaEntitlements, userId, "foodRecognition");
        const checksum = createHash("sha256").update(validated.bytes).digest("hex");
        const recognition = await prisma.$transaction(async (tx) => {
          const asset = await tx.privateMediaAsset.create({
            data: {
              userId,
              storageKey: data.key,
              contentType: validated.mime,
              sizeBytes: validated.bytes.byteLength,
              checksum,
              consentVersion: data.consent.version,
              privacyPolicy: validated.privacyPolicy,
              retainUntil: retentionDeadline(),
            },
          });
          return tx.foodRecognition.create({
            data: {
              userId,
              mediaAssetId: asset.id,
              moderationStatus: "APPROVED",
              provider: estimate.provenance.provider,
              estimate,
              confidence: estimate.confidence,
              provenance: estimate.provenance,
            },
            select: { id: true, estimate: true, confidence: true, reviewStatus: true },
          });
        });
        return { recognition, mustReviewBeforeSave: true };
      } catch (error) {
        if (error instanceof ProviderDisabledError) {
          throw new ApiRouteError(503, "SERVICE_UNAVAILABLE", error.message);
        }
        throw error;
      }
    }
    const extension = data.contentType.split("/")[1];
    const key = randomObjectKey(userId, extension);
    try {
      const upload = await commercialProviders.uploads.createUpload({
        key,
        contentType: data.contentType,
        sizeBytes: data.sizeBytes,
      });
      await prisma.consentRecord.create({
        data: { userId, type: "FOOD_IMAGE", version: data.consent.version },
      });
      return {
        upload,
        retainUntil: retentionDeadline().toISOString(),
        requirements: {
          maxBytes: 8 * 1024 * 1024,
          magicBytesValidatedAfterUpload: true,
          exifPolicy: "Metadata is stripped before provider analysis and private storage.",
        },
      };
    } catch (error) {
      if (error instanceof ProviderDisabledError) {
        throw new ApiRouteError(503, "SERVICE_UNAVAILABLE", error.message);
      }
      throw error;
    }
  },
);
