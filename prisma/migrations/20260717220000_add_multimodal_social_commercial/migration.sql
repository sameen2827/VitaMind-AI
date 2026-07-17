ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPPORT';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'MODERATOR';
ALTER TYPE "ConsentType" ADD VALUE IF NOT EXISTS 'FOOD_IMAGE';
ALTER TYPE "ConsentType" ADD VALUE IF NOT EXISTS 'VOICE_EMOTION';
ALTER TYPE "ConsentType" ADD VALUE IF NOT EXISTS 'SOCIAL_PROFILE';

CREATE TABLE "BillingCustomer" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "provider" TEXT NOT NULL,
  "providerCustomerId" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "BillingCustomer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BillingCustomer_userId_key" ON "BillingCustomer"("userId");
CREATE UNIQUE INDEX "BillingCustomer_provider_providerCustomerId_key" ON "BillingCustomer"("provider","providerCustomerId");
ALTER TABLE "BillingCustomer" ADD CONSTRAINT "BillingCustomer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "Subscription" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "provider" TEXT NOT NULL,
  "providerSubscriptionId" TEXT NOT NULL, "plan" TEXT NOT NULL, "status" TEXT NOT NULL,
  "currentPeriodEnd" TIMESTAMP(3), "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Subscription_provider_providerSubscriptionId_key" ON "Subscription"("provider","providerSubscriptionId");
CREATE INDEX "Subscription_userId_status_idx" ON "Subscription"("userId","status");
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "EntitlementOverride" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "feature" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL,
  "limit" INTEGER, "expiresAt" TIMESTAMP(3), "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EntitlementOverride_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EntitlementOverride_userId_feature_key" ON "EntitlementOverride"("userId","feature");
CREATE INDEX "EntitlementOverride_expiresAt_idx" ON "EntitlementOverride"("expiresAt");
ALTER TABLE "EntitlementOverride" ADD CONSTRAINT "EntitlementOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "FeatureUsage" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "feature" TEXT NOT NULL, "periodKey" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 0, "metadata" JSONB,
  "updatedAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FeatureUsage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FeatureUsage_userId_feature_periodKey_key" ON "FeatureUsage"("userId","feature","periodKey");
CREATE INDEX "FeatureUsage_feature_periodKey_idx" ON "FeatureUsage"("feature","periodKey");
ALTER TABLE "FeatureUsage" ADD CONSTRAINT "FeatureUsage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "BillingWebhookEvent" (
  "id" TEXT NOT NULL, "provider" TEXT NOT NULL, "providerId" TEXT NOT NULL, "type" TEXT NOT NULL,
  "payload" JSONB NOT NULL, "status" TEXT NOT NULL DEFAULT 'RECEIVED', "error" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL, "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BillingWebhookEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BillingWebhookEvent_provider_providerId_key" ON "BillingWebhookEvent"("provider","providerId");
CREATE INDEX "BillingWebhookEvent_status_createdAt_idx" ON "BillingWebhookEvent"("status","createdAt");

CREATE TABLE "PrivateMediaAsset" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "storageKey" TEXT NOT NULL,
  "contentType" TEXT NOT NULL, "sizeBytes" INTEGER NOT NULL, "checksum" TEXT NOT NULL,
  "consentVersion" TEXT NOT NULL, "privacyPolicy" TEXT NOT NULL, "retainUntil" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PrivateMediaAsset_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PrivateMediaAsset_storageKey_key" ON "PrivateMediaAsset"("storageKey");
CREATE INDEX "PrivateMediaAsset_retainUntil_deletedAt_idx" ON "PrivateMediaAsset"("retainUntil","deletedAt");
ALTER TABLE "PrivateMediaAsset" ADD CONSTRAINT "PrivateMediaAsset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "FoodRecognition" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "mediaAssetId" TEXT NOT NULL,
  "moderationStatus" TEXT NOT NULL, "provider" TEXT NOT NULL, "estimate" JSONB NOT NULL,
  "confidence" DOUBLE PRECISION NOT NULL, "provenance" JSONB NOT NULL,
  "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING', "reviewedEstimate" JSONB, "savedMealId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "reviewedAt" TIMESTAMP(3),
  CONSTRAINT "FoodRecognition_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FoodRecognition_userId_createdAt_idx" ON "FoodRecognition"("userId","createdAt" DESC);
ALTER TABLE "FoodRecognition" ADD CONSTRAINT "FoodRecognition_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;
ALTER TABLE "FoodRecognition" ADD CONSTRAINT "FoodRecognition_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "PrivateMediaAsset"("id") ON DELETE CASCADE;

CREATE TABLE "CachedProduct" (
  "id" TEXT NOT NULL, "barcode" TEXT NOT NULL, "name" TEXT NOT NULL,
  "ingredients" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "allergens" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "provenance" JSONB NOT NULL, "provider" TEXT NOT NULL, "retrievedAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CachedProduct_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CachedProduct_barcode_key" ON "CachedProduct"("barcode");
CREATE INDEX "CachedProduct_expiresAt_idx" ON "CachedProduct"("expiresAt");

CREATE TABLE "ProductCorrection" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "productId" TEXT NOT NULL,
  "correction" JSONB NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductCorrection_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ProductCorrection_productId_createdAt_idx" ON "ProductCorrection"("productId","createdAt" DESC);
ALTER TABLE "ProductCorrection" ADD CONSTRAINT "ProductCorrection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;
ALTER TABLE "ProductCorrection" ADD CONSTRAINT "ProductCorrection_productId_fkey" FOREIGN KEY ("productId") REFERENCES "CachedProduct"("id") ON DELETE CASCADE;

CREATE TABLE "VoiceConversation" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "title" TEXT NOT NULL,
  "emotionOptIn" BOOLEAN NOT NULL DEFAULT false, "consentVersion" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VoiceConversation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "VoiceConversation_userId_updatedAt_idx" ON "VoiceConversation"("userId","updatedAt" DESC);
ALTER TABLE "VoiceConversation" ADD CONSTRAINT "VoiceConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "VoiceMessage" (
  "id" TEXT NOT NULL, "conversationId" TEXT NOT NULL, "role" TEXT NOT NULL,
  "content" TEXT NOT NULL, "transcriptReviewed" BOOLEAN NOT NULL DEFAULT false,
  "speechConfidence" DOUBLE PRECISION, "emotionEstimate" JSONB, "safetyOutcome" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VoiceMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "VoiceMessage_conversationId_createdAt_idx" ON "VoiceMessage"("conversationId","createdAt");
ALTER TABLE "VoiceMessage" ADD CONSTRAINT "VoiceMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "VoiceConversation"("id") ON DELETE CASCADE;

CREATE TABLE "SocialProfile" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "handle" TEXT NOT NULL, "displayName" TEXT NOT NULL,
  "bio" TEXT, "visibility" TEXT NOT NULL DEFAULT 'FOLLOWERS', "leaderboardOptIn" BOOLEAN NOT NULL DEFAULT false,
  "sharedAchievements" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "SocialProfile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SocialProfile_userId_key" ON "SocialProfile"("userId");
CREATE UNIQUE INDEX "SocialProfile_handle_key" ON "SocialProfile"("handle");
ALTER TABLE "SocialProfile" ADD CONSTRAINT "SocialProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "SocialFollow" (
  "id" TEXT NOT NULL, "followerId" TEXT NOT NULL, "followingId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "SocialFollow_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SocialFollow_followerId_followingId_key" ON "SocialFollow"("followerId","followingId");
CREATE INDEX "SocialFollow_followingId_createdAt_idx" ON "SocialFollow"("followingId","createdAt");
ALTER TABLE "SocialFollow" ADD CONSTRAINT "SocialFollow_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "User"("id") ON DELETE CASCADE;
ALTER TABLE "SocialFollow" ADD CONSTRAINT "SocialFollow_followingId_fkey" FOREIGN KEY ("followingId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "SocialBlock" (
  "id" TEXT NOT NULL, "blockerId" TEXT NOT NULL, "blockedId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "SocialBlock_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SocialBlock_blockerId_blockedId_key" ON "SocialBlock"("blockerId","blockedId");
ALTER TABLE "SocialBlock" ADD CONSTRAINT "SocialBlock_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "User"("id") ON DELETE CASCADE;
ALTER TABLE "SocialBlock" ADD CONSTRAINT "SocialBlock_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "SocialPost" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "body" TEXT NOT NULL, "visibility" TEXT NOT NULL,
  "shareType" TEXT NOT NULL, "sharedReferenceId" TEXT, "moderationStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "moderation" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "SocialPost_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SocialPost_moderationStatus_createdAt_idx" ON "SocialPost"("moderationStatus","createdAt" DESC);
CREATE INDEX "SocialPost_userId_createdAt_idx" ON "SocialPost"("userId","createdAt" DESC);
ALTER TABLE "SocialPost" ADD CONSTRAINT "SocialPost_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "SocialReport" (
  "id" TEXT NOT NULL, "reporterId" TEXT NOT NULL, "targetType" TEXT NOT NULL, "targetId" TEXT NOT NULL,
  "reason" TEXT NOT NULL, "details" TEXT, "status" TEXT NOT NULL DEFAULT 'OPEN', "resolution" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "resolvedAt" TIMESTAMP(3),
  CONSTRAINT "SocialReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SocialReport_status_createdAt_idx" ON "SocialReport"("status","createdAt");
CREATE INDEX "SocialReport_targetType_targetId_idx" ON "SocialReport"("targetType","targetId");
ALTER TABLE "SocialReport" ADD CONSTRAINT "SocialReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE;

CREATE TABLE "Announcement" (
  "id" TEXT NOT NULL, "title" TEXT NOT NULL, "body" TEXT NOT NULL, "publishedBy" TEXT NOT NULL,
  "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Announcement_active_publishedAt_idx" ON "Announcement"("active","publishedAt" DESC);

CREATE TABLE "Feedback" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "category" TEXT NOT NULL, "rating" INTEGER,
  "message" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Feedback_status_createdAt_idx" ON "Feedback"("status","createdAt");
CREATE INDEX "Feedback_userId_createdAt_idx" ON "Feedback"("userId","createdAt" DESC);
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;
