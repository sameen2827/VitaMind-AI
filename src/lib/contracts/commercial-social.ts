import { z } from "zod";

export const featureKeys = [
  "billing",
  "foodRecognition",
  "barcodeLookup",
  "voiceCoach",
  "voiceEmotion",
  "social",
  "leaderboard",
  "adminConsole",
] as const;
export type FeatureKey = (typeof featureKeys)[number];

export const planKeys = ["FREE", "PLUS", "PRO"] as const;
export type PlanKey = (typeof planKeys)[number];

export const subscriptionStatusSchema = z.enum([
  "NONE",
  "TRIALING",
  "ACTIVE",
  "PAST_DUE",
  "CANCELED",
  "EXPIRED",
]);

export const entitlementSchema = z.object({
  feature: z.enum(featureKeys),
  enabled: z.boolean(),
  limit: z.number().int().nonnegative().nullable(),
  used: z.number().int().nonnegative(),
  periodEndsAt: z.string().datetime().nullable(),
  reason: z.enum(["plan", "override", "flag-disabled", "limit-reached", "unavailable"]),
});

export const billingSummarySchema = z.object({
  plan: z.enum(planKeys),
  status: subscriptionStatusSchema,
  provider: z.string().nullable(),
  renewsAt: z.string().datetime().nullable(),
  entitlements: z.array(entitlementSchema),
});

export const imageConsentSchema = z.object({
  version: z.literal("food-image-v1"),
  accepted: z.literal(true),
  retainUntil: z.string().datetime().optional(),
});

export const foodEstimateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  servingDescription: z.string().trim().min(1).max(160),
  calories: z.number().nonnegative().max(10_000),
  proteinGrams: z.number().nonnegative().max(1_000),
  carbohydrateGrams: z.number().nonnegative().max(1_000),
  fatGrams: z.number().nonnegative().max(1_000),
  confidence: z.number().min(0).max(1),
  provenance: z.object({
    provider: z.string().min(1),
    model: z.string().optional(),
    analyzedAt: z.string().datetime(),
    isEstimate: z.literal(true),
  }),
  warnings: z.array(z.string().max(240)).max(20).default([]),
});

export const foodReviewSchema = z.object({
  recognitionId: z.string().cuid(),
  dietPlanId: z.string().cuid(),
  dayOfWeek: z.number().int().min(0).max(6),
  mealType: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]),
  estimate: foodEstimateSchema,
  confirmed: z.literal(true),
});

export const barcodeLookupSchema = z.object({
  barcode: z.string().trim().min(8).max(14),
});

export const productCorrectionSchema = z.object({
  barcode: z.string().min(8).max(14),
  name: z.string().trim().min(1).max(180).optional(),
  ingredients: z.array(z.string().trim().min(1).max(180)).max(200).optional(),
  note: z.string().trim().max(500).optional(),
});

export const voiceTranscriptionSchema = z.object({
  conversationId: z.string().cuid().optional(),
  transcript: z.string().trim().min(1).max(8_000),
  reviewed: z.literal(true),
  emotionOptIn: z.boolean().default(false),
});

export const socialVisibilitySchema = z.enum(["PUBLIC", "FOLLOWERS", "PRIVATE"]);
export const socialPostSchema = z.object({
  body: z.string().trim().min(1).max(2_000),
  visibility: socialVisibilitySchema.default("FOLLOWERS"),
  shareType: z.enum(["TEXT", "RECIPE", "WORKOUT", "ACHIEVEMENT"]).default("TEXT"),
  sharedReferenceId: z.string().max(128).optional(),
});

export const socialReportSchema = z.object({
  targetType: z.enum(["PROFILE", "POST"]),
  targetId: z.string().min(1).max(128),
  reason: z.enum(["SPAM", "HARASSMENT", "DANGEROUS", "MISINFORMATION", "OTHER"]),
  details: z.string().trim().max(500).optional(),
});

export const socialActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("profile"),
    profile: z.object({
      handle: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/),
      displayName: z.string().trim().min(1).max(80),
      bio: z.string().trim().max(500).optional(),
      visibility: socialVisibilitySchema.default("FOLLOWERS"),
      leaderboardOptIn: z.boolean().default(false),
      sharedAchievements: z.boolean().default(false),
      consentVersion: z.literal("social-profile-v1"),
    }),
  }),
  z.object({ action: z.literal("follow"), userId: z.string().cuid() }),
  z.object({ action: z.literal("unfollow"), userId: z.string().cuid() }),
  z.object({ action: z.literal("block"), userId: z.string().cuid() }),
  z.object({ action: z.literal("unblock"), userId: z.string().cuid() }),
  z.object({ action: z.literal("report"), report: socialReportSchema }),
  z.object({ action: z.literal("post"), post: socialPostSchema }),
]);

export const adminRoles = ["ADMIN", "SUPPORT", "MODERATOR"] as const;
export type AdminRole = (typeof adminRoles)[number];
export const adminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("announcement.publish"),
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(2_000),
  }),
  z.object({
    action: z.literal("moderation.resolve"),
    reportId: z.string().cuid(),
    resolution: z.enum(["DISMISSED", "CONTENT_REMOVED", "ACCOUNT_RESTRICTED"]),
    note: z.string().trim().max(500).optional(),
  }),
]);

export const feedbackSchema = z.object({
  category: z.enum(["GENERAL", "BUG", "SAFETY", "CONTENT"]),
  rating: z.number().int().min(1).max(5).optional(),
  message: z.string().trim().min(3).max(2_000),
  confirmsNoSensitiveWellnessText: z.literal(true),
});

export const webhookEventSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.enum([
    "subscription.created",
    "subscription.updated",
    "subscription.canceled",
    "subscription.expired",
  ]),
  occurredAt: z.string().datetime(),
  customerId: z.string().min(1).max(200),
  subscriptionId: z.string().min(1).max(200),
  userId: z.string().cuid(),
  plan: z.enum(planKeys),
  status: subscriptionStatusSchema,
  periodEndsAt: z.string().datetime().nullable(),
});
