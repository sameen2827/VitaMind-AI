-- Additive wellness expansion. This migration intentionally does not backfill or mutate existing rows.
CREATE TABLE "Habit" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "name" TEXT NOT NULL,
  "description" TEXT, "color" TEXT, "kind" TEXT NOT NULL DEFAULT 'CUSTOM', "schedule" JSONB NOT NULL,
  "targetCount" INTEGER NOT NULL DEFAULT 1, "timezone" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true, "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Habit_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "HabitCompletion" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "habitId" TEXT NOT NULL,
  "localDate" DATE NOT NULL, "count" INTEGER NOT NULL DEFAULT 1,
  "occurredAt" TIMESTAMP(3) NOT NULL, "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HabitCompletion_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "LongTermGoal" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "title" TEXT NOT NULL,
  "description" TEXT, "unit" TEXT NOT NULL, "direction" TEXT NOT NULL DEFAULT 'INCREASE',
  "startValue" DOUBLE PRECISION NOT NULL, "targetValue" DOUBLE PRECISION NOT NULL,
  "startDate" DATE NOT NULL, "targetDate" DATE, "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LongTermGoal_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "GoalMilestone" (
  "id" TEXT NOT NULL, "goalId" TEXT NOT NULL, "label" TEXT NOT NULL,
  "targetValue" DOUBLE PRECISION NOT NULL, "reachedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GoalMilestone_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "GoalProgressEvent" (
  "id" TEXT NOT NULL, "goalId" TEXT NOT NULL, "value" DOUBLE PRECISION NOT NULL,
  "measuredAt" TIMESTAMP(3) NOT NULL, "note" TEXT, "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GoalProgressEvent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "BodyCompositionMeasurement" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "measuredAt" TIMESTAMP(3) NOT NULL,
  "weightKg" DOUBLE PRECISION, "bodyFatPct" DOUBLE PRECISION, "muscleMassKg" DOUBLE PRECISION,
  "waistCm" DOUBLE PRECISION, "chestCm" DOUBLE PRECISION, "hipCm" DOUBLE PRECISION,
  "neckCm" DOUBLE PRECISION, "armCm" DOUBLE PRECISION, "bmi" DOUBLE PRECISION,
  "source" TEXT NOT NULL DEFAULT 'MANUAL', "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BodyCompositionMeasurement_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "WellnessTimelineEvent" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "domainEventKey" TEXT NOT NULL,
  "type" TEXT NOT NULL, "title" TEXT NOT NULL, "summary" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL, "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WellnessTimelineEvent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "WellnessLedgerEntry" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "idempotencyKey" TEXT NOT NULL,
  "transactionId" TEXT NOT NULL, "currency" TEXT NOT NULL, "amount" INTEGER NOT NULL,
  "reason" TEXT NOT NULL, "referenceType" TEXT, "referenceId" TEXT, "metadata" JSONB,
  "occurredAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WellnessLedgerEntry_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Reward" (
  "id" TEXT NOT NULL, "slug" TEXT NOT NULL, "title" TEXT NOT NULL,
  "description" TEXT NOT NULL, "coinCost" INTEGER NOT NULL, "active" BOOLEAN NOT NULL DEFAULT true,
  "metadata" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Reward_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RewardRedemption" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "rewardId" TEXT NOT NULL,
  "transactionId" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'REDEEMED',
  "redeemedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RewardRedemption_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Badge" (
  "id" TEXT NOT NULL, "slug" TEXT NOT NULL, "title" TEXT NOT NULL,
  "description" TEXT NOT NULL, "icon" TEXT NOT NULL, "criteria" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Badge_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "BadgeAward" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "badgeId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL, "awardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "evidence" JSONB, CONSTRAINT "BadgeAward_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "WellnessSeason" (
  "id" TEXT NOT NULL, "slug" TEXT NOT NULL, "title" TEXT NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT false, "rules" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WellnessSeason_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SeasonParticipant" (
  "id" TEXT NOT NULL, "seasonId" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "xp" INTEGER NOT NULL DEFAULT 0, "coins" INTEGER NOT NULL DEFAULT 0,
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SeasonParticipant_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "WellnessPrediction" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "kind" TEXT NOT NULL,
  "algorithmVersion" TEXT NOT NULL, "prediction" JSONB NOT NULL, "evidence" JSONB NOT NULL,
  "confidence" DOUBLE PRECISION NOT NULL, "disclaimer" TEXT NOT NULL,
  "generatedAt" TIMESTAMP(3) NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WellnessPrediction_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "WellnessActivityRollup" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "localDate" DATE NOT NULL,
  "timezone" TEXT NOT NULL, "scheduledCount" INTEGER NOT NULL DEFAULT 0,
  "completedCount" INTEGER NOT NULL DEFAULT 0, "completionPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "activityCount" INTEGER NOT NULL DEFAULT 0, "breakdown" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WellnessActivityRollup_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "NotificationPreference" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
  "pushEnabled" BOOLEAN NOT NULL DEFAULT false, "emailEnabled" BOOLEAN NOT NULL DEFAULT false,
  "quietHoursEnabled" BOOLEAN NOT NULL DEFAULT false, "quietStart" TEXT, "quietEnd" TEXT,
  "timezone" TEXT NOT NULL DEFAULT 'UTC', "smartRulesEnabled" BOOLEAN NOT NULL DEFAULT true,
  "categories" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "NotificationSchedule" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "type" TEXT NOT NULL,
  "title" TEXT NOT NULL, "body" TEXT NOT NULL, "channel" TEXT NOT NULL,
  "schedule" JSONB NOT NULL, "nextRunAt" TIMESTAMP(3) NOT NULL, "lastRunAt" TIMESTAMP(3),
  "active" BOOLEAN NOT NULL DEFAULT true, "smartRule" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NotificationSchedule_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "NotificationDeliveryAttempt" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "scheduleId" TEXT, "notificationId" TEXT,
  "idempotencyKey" TEXT NOT NULL, "channel" TEXT NOT NULL, "provider" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING', "attempt" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3, "nextAttemptAt" TIMESTAMP(3) NOT NULL,
  "providerRef" TEXT, "lastError" TEXT, "deliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NotificationDeliveryAttempt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "HabitCompletion_idempotencyKey_key" ON "HabitCompletion"("idempotencyKey");
CREATE INDEX "Habit_userId_active_createdAt_idx" ON "Habit"("userId", "active", "createdAt");
CREATE INDEX "HabitCompletion_userId_localDate_idx" ON "HabitCompletion"("userId", "localDate" DESC);
CREATE INDEX "HabitCompletion_habitId_localDate_idx" ON "HabitCompletion"("habitId", "localDate" DESC);
CREATE INDEX "LongTermGoal_userId_status_createdAt_idx" ON "LongTermGoal"("userId", "status", "createdAt");
CREATE INDEX "GoalMilestone_goalId_targetValue_idx" ON "GoalMilestone"("goalId", "targetValue");
CREATE UNIQUE INDEX "GoalProgressEvent_idempotencyKey_key" ON "GoalProgressEvent"("idempotencyKey");
CREATE INDEX "GoalProgressEvent_goalId_measuredAt_idx" ON "GoalProgressEvent"("goalId", "measuredAt" DESC);
CREATE INDEX "BodyCompositionMeasurement_userId_measuredAt_idx" ON "BodyCompositionMeasurement"("userId", "measuredAt" DESC);
CREATE UNIQUE INDEX "WellnessTimelineEvent_domainEventKey_key" ON "WellnessTimelineEvent"("domainEventKey");
CREATE INDEX "WellnessTimelineEvent_userId_occurredAt_idx" ON "WellnessTimelineEvent"("userId", "occurredAt" DESC);
CREATE UNIQUE INDEX "WellnessLedgerEntry_idempotencyKey_key" ON "WellnessLedgerEntry"("idempotencyKey");
CREATE INDEX "WellnessLedgerEntry_userId_currency_occurredAt_idx" ON "WellnessLedgerEntry"("userId", "currency", "occurredAt" DESC);
CREATE INDEX "WellnessLedgerEntry_transactionId_idx" ON "WellnessLedgerEntry"("transactionId");
CREATE UNIQUE INDEX "Reward_slug_key" ON "Reward"("slug");
CREATE UNIQUE INDEX "RewardRedemption_transactionId_key" ON "RewardRedemption"("transactionId");
CREATE INDEX "RewardRedemption_userId_redeemedAt_idx" ON "RewardRedemption"("userId", "redeemedAt" DESC);
CREATE UNIQUE INDEX "Badge_slug_key" ON "Badge"("slug");
CREATE UNIQUE INDEX "BadgeAward_idempotencyKey_key" ON "BadgeAward"("idempotencyKey");
CREATE UNIQUE INDEX "BadgeAward_userId_badgeId_key" ON "BadgeAward"("userId", "badgeId");
CREATE INDEX "BadgeAward_userId_awardedAt_idx" ON "BadgeAward"("userId", "awardedAt" DESC);
CREATE UNIQUE INDEX "WellnessSeason_slug_key" ON "WellnessSeason"("slug");
CREATE UNIQUE INDEX "SeasonParticipant_seasonId_userId_key" ON "SeasonParticipant"("seasonId", "userId");
CREATE INDEX "SeasonParticipant_userId_updatedAt_idx" ON "SeasonParticipant"("userId", "updatedAt" DESC);
CREATE INDEX "WellnessPrediction_userId_kind_generatedAt_idx" ON "WellnessPrediction"("userId", "kind", "generatedAt" DESC);
CREATE INDEX "WellnessPrediction_expiresAt_idx" ON "WellnessPrediction"("expiresAt");
CREATE UNIQUE INDEX "WellnessActivityRollup_userId_localDate_key" ON "WellnessActivityRollup"("userId", "localDate");
CREATE INDEX "WellnessActivityRollup_userId_localDate_idx" ON "WellnessActivityRollup"("userId", "localDate" DESC);
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");
CREATE INDEX "NotificationSchedule_userId_active_nextRunAt_idx" ON "NotificationSchedule"("userId", "active", "nextRunAt");
CREATE INDEX "NotificationSchedule_active_nextRunAt_idx" ON "NotificationSchedule"("active", "nextRunAt");
CREATE UNIQUE INDEX "NotificationDeliveryAttempt_idempotencyKey_key" ON "NotificationDeliveryAttempt"("idempotencyKey");
CREATE INDEX "NotificationDeliveryAttempt_status_nextAttemptAt_idx" ON "NotificationDeliveryAttempt"("status", "nextAttemptAt");
CREATE INDEX "NotificationDeliveryAttempt_userId_createdAt_idx" ON "NotificationDeliveryAttempt"("userId", "createdAt" DESC);

ALTER TABLE "Habit" ADD CONSTRAINT "Habit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HabitCompletion" ADD CONSTRAINT "HabitCompletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HabitCompletion" ADD CONSTRAINT "HabitCompletion_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LongTermGoal" ADD CONSTRAINT "LongTermGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoalMilestone" ADD CONSTRAINT "GoalMilestone_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "LongTermGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoalProgressEvent" ADD CONSTRAINT "GoalProgressEvent_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "LongTermGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BodyCompositionMeasurement" ADD CONSTRAINT "BodyCompositionMeasurement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WellnessTimelineEvent" ADD CONSTRAINT "WellnessTimelineEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WellnessLedgerEntry" ADD CONSTRAINT "WellnessLedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RewardRedemption" ADD CONSTRAINT "RewardRedemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RewardRedemption" ADD CONSTRAINT "RewardRedemption_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "Reward"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BadgeAward" ADD CONSTRAINT "BadgeAward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BadgeAward" ADD CONSTRAINT "BadgeAward_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "Badge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SeasonParticipant" ADD CONSTRAINT "SeasonParticipant_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "WellnessSeason"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeasonParticipant" ADD CONSTRAINT "SeasonParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WellnessPrediction" ADD CONSTRAINT "WellnessPrediction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WellnessActivityRollup" ADD CONSTRAINT "WellnessActivityRollup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationSchedule" ADD CONSTRAINT "NotificationSchedule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationDeliveryAttempt" ADD CONSTRAINT "NotificationDeliveryAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationDeliveryAttempt" ADD CONSTRAINT "NotificationDeliveryAttempt_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "NotificationSchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;
