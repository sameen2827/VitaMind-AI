-- Additive score-engine storage. Apply with the normal deployment process.
CREATE TABLE "DailyMetricRollup" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "localDate" DATE NOT NULL,
    "timezone" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "windowEnd" TIMESTAMP(3) NOT NULL,
    "hydrationMl" INTEGER,
    "hydrationTargetMl" INTEGER,
    "sleepMinutes" INTEGER,
    "sleepQuality" DOUBLE PRECISION,
    "mood" DOUBLE PRECISION,
    "stress" DOUBLE PRECISION,
    "energy" DOUBLE PRECISION,
    "activityMinutes" INTEGER,
    "activityTargetMinutes" INTEGER,
    "nutritionPlannedMeals" INTEGER,
    "nutritionAdherentMeals" INTEGER,
    "weightKg" DOUBLE PRECISION,
    "weightTrendKgPerWeek" DOUBLE PRECISION,
    "consistencyRatio" DOUBLE PRECISION,
    "inputProvenance" JSONB NOT NULL,
    "missingData" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DailyMetricRollup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WellnessScoreSnapshot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rollupId" TEXT,
    "algorithmVersion" TEXT NOT NULL,
    "localDate" DATE NOT NULL,
    "timezone" TEXT NOT NULL,
    "score" DOUBLE PRECISION,
    "physical" DOUBLE PRECISION,
    "mental" DOUBLE PRECISION,
    "nutrition" DOUBLE PRECISION,
    "hydration" DOUBLE PRECISION,
    "sleep" DOUBLE PRECISION,
    "activity" DOUBLE PRECISION,
    "consistency" DOUBLE PRECISION,
    "confidence" DOUBLE PRECISION NOT NULL,
    "inputProvenance" JSONB NOT NULL,
    "missingData" JSONB NOT NULL,
    "explanation" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WellnessScoreSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DailyMetricRollup_userId_localDate_key" ON "DailyMetricRollup"("userId", "localDate");
CREATE INDEX "DailyMetricRollup_userId_localDate_idx" ON "DailyMetricRollup"("userId", "localDate" DESC);
CREATE UNIQUE INDEX "WellnessScoreSnapshot_userId_localDate_algorithmVersion_key" ON "WellnessScoreSnapshot"("userId", "localDate", "algorithmVersion");
CREATE INDEX "WellnessScoreSnapshot_userId_localDate_idx" ON "WellnessScoreSnapshot"("userId", "localDate" DESC);
CREATE INDEX "WellnessScoreSnapshot_rollupId_idx" ON "WellnessScoreSnapshot"("rollupId");

ALTER TABLE "DailyMetricRollup"
ADD CONSTRAINT "DailyMetricRollup_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WellnessScoreSnapshot"
ADD CONSTRAINT "WellnessScoreSnapshot_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WellnessScoreSnapshot"
ADD CONSTRAINT "WellnessScoreSnapshot_rollupId_fkey"
FOREIGN KEY ("rollupId") REFERENCES "DailyMetricRollup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
