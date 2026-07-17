-- Additive AI memory schema. This migration does not update or delete existing data.
CREATE TYPE "AiMemoryCategory" AS ENUM (
    'GOAL',
    'PREFERENCE',
    'HABIT',
    'TREND',
    'WELLNESS_PREFERENCE'
);

CREATE TYPE "AiMemorySourceType" AS ENUM (
    'USER_STATEMENT',
    'USER_CORRECTION',
    'CONVERSATION_SUMMARY',
    'PROFILE',
    'TRACKER',
    'SYSTEM'
);

ALTER TABLE "AiUsageRecord"
    ADD COLUMN "cachedTokens" INTEGER,
    ADD COLUMN "conversationId" TEXT,
    ADD COLUMN "promptVersionId" TEXT,
    ADD COLUMN "inputCharacters" INTEGER,
    ADD COLUMN "outputCharacters" INTEGER,
    ADD COLUMN "finishReason" TEXT,
    ADD COLUMN "errorCode" TEXT,
    ADD COLUMN "metadata" JSONB;

CREATE TABLE "ConversationSummary" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "fromMessageCreatedAt" TIMESTAMP(3),
    "throughMessageCreatedAt" TIMESTAMP(3),
    "messageCount" INTEGER NOT NULL,
    "tokenCount" INTEGER,
    "provenance" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ConversationSummary_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiMemory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "category" "AiMemoryCategory" NOT NULL,
    "key" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "normalizedContent" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "provenance" JSONB,
    "embeddingProvider" TEXT,
    "embeddingModel" TEXT,
    "embeddingDimensions" INTEGER,
    "embeddingReference" TEXT,
    "lastConfirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AiMemory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiMemorySource" (
    "id" TEXT NOT NULL,
    "memoryId" TEXT NOT NULL,
    "sourceType" "AiMemorySourceType" NOT NULL,
    "sourceId" TEXT,
    "excerpt" TEXT,
    "provenance" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiMemorySource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserContextSnapshot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "context" JSONB NOT NULL,
    "provenance" JSONB,
    "sourceAsOf" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserContextSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PromptVersion" (
    "id" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PromptVersion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiUsageRecord_conversationId_idx" ON "AiUsageRecord"("conversationId");
CREATE INDEX "AiUsageRecord_promptVersionId_idx" ON "AiUsageRecord"("promptVersionId");
CREATE INDEX "ConversationSummary_userId_createdAt_idx"
    ON "ConversationSummary"("userId", "createdAt" DESC);
CREATE INDEX "ConversationSummary_conversationId_throughMessageCreatedAt_idx"
    ON "ConversationSummary"("conversationId", "throughMessageCreatedAt" DESC);
CREATE INDEX "AiMemory_userId_deletedAt_pinned_updatedAt_idx"
    ON "AiMemory"("userId", "deletedAt", "pinned", "updatedAt" DESC);
CREATE INDEX "AiMemory_userId_category_key_idx"
    ON "AiMemory"("userId", "category", "key");
CREATE INDEX "AiMemory_expiresAt_idx" ON "AiMemory"("expiresAt");
CREATE INDEX "AiMemorySource_memoryId_createdAt_idx"
    ON "AiMemorySource"("memoryId", "createdAt" DESC);
CREATE INDEX "AiMemorySource_sourceType_sourceId_idx"
    ON "AiMemorySource"("sourceType", "sourceId");
CREATE INDEX "UserContextSnapshot_userId_createdAt_idx"
    ON "UserContextSnapshot"("userId", "createdAt" DESC);
CREATE INDEX "UserContextSnapshot_expiresAt_idx" ON "UserContextSnapshot"("expiresAt");
CREATE UNIQUE INDEX "PromptVersion_feature_version_key"
    ON "PromptVersion"("feature", "version");
CREATE INDEX "PromptVersion_feature_active_idx" ON "PromptVersion"("feature", "active");

ALTER TABLE "ConversationSummary"
    ADD CONSTRAINT "ConversationSummary_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConversationSummary"
    ADD CONSTRAINT "ConversationSummary_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "AiConversation"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiMemory"
    ADD CONSTRAINT "AiMemory_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiMemorySource"
    ADD CONSTRAINT "AiMemorySource_memoryId_fkey"
    FOREIGN KEY ("memoryId") REFERENCES "AiMemory"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserContextSnapshot"
    ADD CONSTRAINT "UserContextSnapshot_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiUsageRecord"
    ADD CONSTRAINT "AiUsageRecord_promptVersionId_fkey"
    FOREIGN KEY ("promptVersionId") REFERENCES "PromptVersion"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
