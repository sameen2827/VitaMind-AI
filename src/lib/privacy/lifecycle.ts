import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export type RetentionPolicy = {
  resource: string;
  retainDays: number;
  action: "delete" | "anonymize";
};

export const DEFAULT_RETENTION_POLICIES: readonly RetentionPolicy[] = [
  { resource: "audit-detail", retainDays: 365, action: "anonymize" },
  { resource: "connector-sync-attempt", retainDays: 90, action: "delete" },
  { resource: "webhook-event", retainDays: 30, action: "delete" },
  { resource: "private-media", retainDays: 30, action: "delete" },
  { resource: "deletion-token", retainDays: 1, action: "delete" },
];

export type DeletionConfirmation = {
  token: string;
  tokenHash: string;
  expiresAt: Date;
};

export function issueDeletionConfirmation(now = new Date()): DeletionConfirmation {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: new Date(now.getTime() + 15 * 60_000),
  };
}

export function verifyDeletionConfirmation(
  token: string,
  expectedHash: string,
  expiresAt: Date,
  now = new Date(),
): boolean {
  if (expiresAt <= now) return false;
  const actual = Buffer.from(createHash("sha256").update(token).digest("hex"));
  const expected = Buffer.from(expectedHash);
  return actual.byteLength === expected.byteLength && timingSafeEqual(actual, expected);
}

export function assertPrivacyOwner(actorUserId: string, resourceUserId: string): void {
  if (!actorUserId || actorUserId !== resourceUserId) throw new Error("FORBIDDEN");
}

export type StructuredUserExport = {
  schemaVersion: "1.0";
  exportedAt: string;
  user: unknown;
  preferences: unknown;
  health: Record<string, unknown>;
  ai: Record<string, unknown>;
  connectors: unknown[];
  consents: unknown[];
  audit: unknown[];
};

export function buildStructuredExport(
  data: Omit<StructuredUserExport, "schemaVersion" | "exportedAt">,
  now = new Date(),
): StructuredUserExport {
  return { schemaVersion: "1.0", exportedAt: now.toISOString(), ...data };
}
