CREATE TYPE "ConnectorProvider" AS ENUM ('APPLE_HEALTH', 'HEALTH_CONNECT', 'GOOGLE_FIT', 'FITBIT', 'GARMIN', 'CALENDAR');
CREATE TYPE "ConnectorConnectionStatus" AS ENUM ('PENDING', 'ACTIVE', 'DEGRADED', 'REVOKED');

ALTER TABLE "UserPreferences"
  ADD COLUMN "locale" TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN "healthDataRetentionDays" INTEGER NOT NULL DEFAULT 365;

CREATE TABLE "ConnectorConnection" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "provider" "ConnectorProvider" NOT NULL,
  "status" "ConnectorConnectionStatus" NOT NULL DEFAULT 'PENDING',
  "externalAccountRef" TEXT,
  "encryptedCredential" JSONB,
  "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "cursor" TEXT,
  "cursorUpdatedAt" TIMESTAMP(3),
  "lastSyncedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "deletionRequestedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ConnectorConnection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ConnectorSyncAttempt" (
  "id" TEXT NOT NULL, "connectionId" TEXT NOT NULL, "status" TEXT NOT NULL,
  "cursorBefore" TEXT, "cursorAfter" TEXT, "recordCount" INTEGER NOT NULL DEFAULT 0,
  "errorCode" TEXT, "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3), CONSTRAINT "ConnectorSyncAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ConnectorWebhookEvent" (
  "id" TEXT NOT NULL, "provider" "ConnectorProvider" NOT NULL, "providerEventId" TEXT NOT NULL,
  "dedupeKey" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'RECEIVED',
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "processedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "ConnectorWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ConnectorImport" (
  "id" TEXT NOT NULL, "connectionId" TEXT NOT NULL, "providerRecordId" TEXT NOT NULL,
  "kind" TEXT NOT NULL, "occurredAt" TIMESTAMP(3) NOT NULL, "provenance" JSONB NOT NULL,
  "payload" JSONB NOT NULL, "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ConnectorImport_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PushSubscription" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "endpoint" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL, "auth" TEXT NOT NULL, "expiresAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AccountDeletionConfirmation" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL, "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccountDeletionConfirmation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AccountDeletionTombstone" (
  "id" TEXT NOT NULL, "subjectHash" TEXT NOT NULL, "deletionReason" TEXT NOT NULL,
  "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "auditVersion" TEXT NOT NULL,
  CONSTRAINT "AccountDeletionTombstone_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfflineMutationReceipt" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "idempotencyKey" TEXT NOT NULL,
  "kind" TEXT NOT NULL, "resourceId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OfflineMutationReceipt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ConnectorConnection_userId_provider_key" ON "ConnectorConnection"("userId", "provider");
CREATE INDEX "ConnectorConnection_status_updatedAt_idx" ON "ConnectorConnection"("status", "updatedAt");
CREATE INDEX "ConnectorSyncAttempt_connectionId_startedAt_idx" ON "ConnectorSyncAttempt"("connectionId", "startedAt" DESC);
CREATE INDEX "ConnectorSyncAttempt_status_startedAt_idx" ON "ConnectorSyncAttempt"("status", "startedAt");
CREATE UNIQUE INDEX "ConnectorWebhookEvent_dedupeKey_key" ON "ConnectorWebhookEvent"("dedupeKey");
CREATE UNIQUE INDEX "ConnectorWebhookEvent_provider_providerEventId_key" ON "ConnectorWebhookEvent"("provider", "providerEventId");
CREATE INDEX "ConnectorWebhookEvent_status_receivedAt_idx" ON "ConnectorWebhookEvent"("status", "receivedAt");
CREATE INDEX "ConnectorWebhookEvent_expiresAt_idx" ON "ConnectorWebhookEvent"("expiresAt");
CREATE UNIQUE INDEX "ConnectorImport_connectionId_providerRecordId_kind_key" ON "ConnectorImport"("connectionId", "providerRecordId", "kind");
CREATE INDEX "ConnectorImport_connectionId_occurredAt_idx" ON "ConnectorImport"("connectionId", "occurredAt" DESC);
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX "PushSubscription_userId_revokedAt_idx" ON "PushSubscription"("userId", "revokedAt");
CREATE UNIQUE INDEX "AccountDeletionConfirmation_tokenHash_key" ON "AccountDeletionConfirmation"("tokenHash");
CREATE INDEX "AccountDeletionConfirmation_userId_expiresAt_idx" ON "AccountDeletionConfirmation"("userId", "expiresAt");
CREATE UNIQUE INDEX "AccountDeletionTombstone_subjectHash_key" ON "AccountDeletionTombstone"("subjectHash");
CREATE UNIQUE INDEX "OfflineMutationReceipt_userId_idempotencyKey_key" ON "OfflineMutationReceipt"("userId", "idempotencyKey");
CREATE INDEX "OfflineMutationReceipt_userId_createdAt_idx" ON "OfflineMutationReceipt"("userId", "createdAt" DESC);

ALTER TABLE "ConnectorConnection" ADD CONSTRAINT "ConnectorConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConnectorSyncAttempt" ADD CONSTRAINT "ConnectorSyncAttempt_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "ConnectorConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConnectorImport" ADD CONSTRAINT "ConnectorImport_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "ConnectorConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AccountDeletionConfirmation" ADD CONSTRAINT "AccountDeletionConfirmation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OfflineMutationReceipt" ADD CONSTRAINT "OfflineMutationReceipt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
