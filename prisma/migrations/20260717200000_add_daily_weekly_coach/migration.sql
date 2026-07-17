-- Additive daily/weekly coach generation, queue, and object metadata storage.
CREATE TYPE "CoachGenerationStatus" AS ENUM ('QUEUED', 'GENERATING', 'READY', 'FAILED');

CREATE TABLE "DailyCoachBrief" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "localDate" DATE NOT NULL,
    "timezone" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "CoachGenerationStatus" NOT NULL DEFAULT 'QUEUED',
    "idempotencyKey" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "algorithmVersion" TEXT NOT NULL,
    "content" JSONB,
    "fallbackUsed" BOOLEAN NOT NULL DEFAULT false,
    "delivery" JSONB,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "generatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DailyCoachBrief_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ArtifactMetadata" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ArtifactMetadata_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WeeklyReflection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "weekStart" DATE NOT NULL,
    "weekEnd" DATE NOT NULL,
    "timezone" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "CoachGenerationStatus" NOT NULL DEFAULT 'QUEUED',
    "idempotencyKey" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "algorithmVersion" TEXT NOT NULL,
    "content" JSONB,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "disclaimer" TEXT NOT NULL,
    "delivery" JSONB,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "generatedAt" TIMESTAMP(3),
    "artifactId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WeeklyReflection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CoachGenerationJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "queue" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "CoachGenerationStatus" NOT NULL DEFAULT 'QUEUED',
    "payload" JSONB NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "runAfter" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT,
    "lastError" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CoachGenerationJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DailyCoachBrief_idempotencyKey_key" ON "DailyCoachBrief"("idempotencyKey");
CREATE UNIQUE INDEX "DailyCoachBrief_userId_localDate_version_key" ON "DailyCoachBrief"("userId", "localDate", "version");
CREATE INDEX "DailyCoachBrief_userId_localDate_idx" ON "DailyCoachBrief"("userId", "localDate" DESC);
CREATE INDEX "DailyCoachBrief_status_nextAttemptAt_idx" ON "DailyCoachBrief"("status", "nextAttemptAt");
CREATE UNIQUE INDEX "WeeklyReflection_idempotencyKey_key" ON "WeeklyReflection"("idempotencyKey");
CREATE UNIQUE INDEX "WeeklyReflection_artifactId_key" ON "WeeklyReflection"("artifactId");
CREATE UNIQUE INDEX "WeeklyReflection_userId_weekStart_version_key" ON "WeeklyReflection"("userId", "weekStart", "version");
CREATE INDEX "WeeklyReflection_userId_weekStart_idx" ON "WeeklyReflection"("userId", "weekStart" DESC);
CREATE INDEX "WeeklyReflection_status_nextAttemptAt_idx" ON "WeeklyReflection"("status", "nextAttemptAt");
CREATE UNIQUE INDEX "CoachGenerationJob_idempotencyKey_key" ON "CoachGenerationJob"("idempotencyKey");
CREATE INDEX "CoachGenerationJob_queue_status_runAfter_idx" ON "CoachGenerationJob"("queue", "status", "runAfter");
CREATE INDEX "CoachGenerationJob_userId_createdAt_idx" ON "CoachGenerationJob"("userId", "createdAt" DESC);
CREATE INDEX "CoachGenerationJob_type_targetId_idx" ON "CoachGenerationJob"("type", "targetId");
CREATE UNIQUE INDEX "ArtifactMetadata_storageKey_key" ON "ArtifactMetadata"("storageKey");
CREATE INDEX "ArtifactMetadata_userId_createdAt_idx" ON "ArtifactMetadata"("userId", "createdAt" DESC);
CREATE INDEX "ArtifactMetadata_kind_createdAt_idx" ON "ArtifactMetadata"("kind", "createdAt" DESC);

ALTER TABLE "DailyCoachBrief" ADD CONSTRAINT "DailyCoachBrief_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WeeklyReflection" ADD CONSTRAINT "WeeklyReflection_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WeeklyReflection" ADD CONSTRAINT "WeeklyReflection_artifactId_fkey"
FOREIGN KEY ("artifactId") REFERENCES "ArtifactMetadata"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CoachGenerationJob" ADD CONSTRAINT "CoachGenerationJob_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ArtifactMetadata" ADD CONSTRAINT "ArtifactMetadata_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
