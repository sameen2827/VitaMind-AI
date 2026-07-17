-- Additive observability only; no existing rows or columns are modified.
CREATE TABLE "AiUsageRecord" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "userId" TEXT,
    "feature" TEXT NOT NULL,
    "provider" TEXT,
    "model" TEXT,
    "status" TEXT NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "latencyMs" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUsageRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiUsageRecord_userId_createdAt_idx"
    ON "AiUsageRecord"("userId", "createdAt" DESC);
CREATE INDEX "AiUsageRecord_feature_createdAt_idx"
    ON "AiUsageRecord"("feature", "createdAt" DESC);
CREATE INDEX "AiUsageRecord_requestId_idx" ON "AiUsageRecord"("requestId");

ALTER TABLE "AiUsageRecord"
    ADD CONSTRAINT "AiUsageRecord_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
