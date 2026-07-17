# Enterprise operations

## Service objectives

- Availability: 99.9% monthly for authenticated tracking writes, excluding announced maintenance.
- Latency: 95% of non-AI API requests under 500 ms; 95% of queued AI requests acknowledged under 1 s.
- Durability: 99.99% successful accepted tracker writes, measured by idempotency outcomes.
- Recovery: RPO 15 minutes and RTO 60 minutes for PostgreSQL. Review the error budget weekly.
- Alert when readiness fails for 2 minutes, 5xx exceeds 2% for 5 minutes, queue age exceeds 10 minutes,
  or AI failure exceeds 10% for 15 minutes. Liveness is process-only; readiness checks PostgreSQL.

## Release and canary

1. Run CI against a clean PostgreSQL instance and review migration SQL.
2. Trigger the release-candidate workflow. Its protected environments are approval records only and do
   not deploy.
3. The deployment operator deploys the immutable digest to 5%, checks SLOs for 30 minutes, then moves
   to 25%, 50%, and 100% with an approval at each stage.
4. Never enable connectors without provider approval, OAuth callbacks, webhook verification,
   `CONNECTOR_ENCRYPTION_KEY`, key rotation ownership, and deletion/revocation tests.
5. Apple Health browser access is not supported. It requires an entitled native/provider application.

## Rollback

Stop traffic expansion, route traffic to the previous immutable image, and disable new feature flags.
Database migrations are additive; do not reverse them during an incident. If a data-writing feature
caused the incident, disable it and deploy a forward fix. Record image digests and migration versions.

## Backup and restore

- Use encrypted PostgreSQL point-in-time recovery with automated daily snapshots in a separate account.
- Test restore monthly into an isolated project with production credentials and outbound networking
  disabled. Verify row counts, constraints, migration history, and a sampled encrypted credential.
- Rotate backup access quarterly. Never copy production wellness records to developer environments.
- A restore is complete only after readiness, synthetic writes, export, and deletion workflows pass.

## Incident response

Declare severity, assign incident commander and scribe, freeze releases, preserve redacted telemetry,
and revoke exposed credentials. Do not paste tokens, journals, symptoms, email addresses, or connector
payloads into tickets. Notify privacy/security owners for suspected disclosure. Produce a blameless
timeline, scope, user impact, remediation, and follow-up within five business days.

## Retention and deletion

Run `npm run privacy:retention` daily under a singleton scheduler. Webhook metadata is retained at most
30 days, sync attempts 90 days, and confirmation tokens one day. User-selected health retention is
stored in preferences; production jobs must delete records beyond that window after legal-hold checks.
Account deletion requires password re-authentication and a short-lived confirmation token, cascades
user-owned rows, and leaves only a salted subject hash, reason, date, and audit version tombstone.
Audit deletion counts, never deleted content.

## Connector keys and webhooks

Use a base64-encoded random 32-byte `CONNECTOR_ENCRYPTION_KEY` and a versioned key ID. Keep old keys
available during envelope rotation. Provider webhook handlers must verify signatures before recording
the SHA-256 dedupe key, acknowledge duplicates, update cursors transactionally, and store provenance on
every import. Revocation calls the provider first and then erases local credentials. A failed provider
revocation remains degraded and retryable, not falsely revoked.

## Dependency policy

CI reports all production advisories and blocks critical findings. Triage critical findings within 24 hours,
high within 7 days, and moderate within 30 days; high findings require a tracked release decision. Exceptions require owner, exploitability rationale,
compensating controls, and expiry. Lockfile updates require tests and migration validation.

## Observability and privacy

Pass request/trace IDs across API, query, AI, and queue boundaries. Emit counts and durations, not
prompts or wellness payloads. The logger redacts credential-like fields and bearer tokens. Error
monitoring and tracing adapters must run the same redaction before export. Health endpoints expose only
component state and must remain `no-store`.
