import type { z } from "zod";
import type {
  adminActionSchema,
  AdminRole,
  webhookEventSchema,
} from "@/lib/contracts/commercial-social";

export type BillingEvent = z.infer<typeof webhookEventSchema>;

export interface BillingProjection {
  hasWebhookEvent(provider: string, eventId: string): Promise<boolean>;
  applyWebhookEvent(provider: string, event: BillingEvent): Promise<void>;
}

export async function projectBillingWebhook(
  projection: BillingProjection,
  provider: string,
  event: BillingEvent,
) {
  if (await projection.hasWebhookEvent(provider, event.id)) {
    return { processed: false, duplicate: true };
  }
  await projection.applyWebhookEvent(provider, event);
  return { processed: true, duplicate: false };
}

export class MemoryBillingProjection implements BillingProjection {
  readonly events = new Set<string>();
  readonly applied: BillingEvent[] = [];
  async hasWebhookEvent(provider: string, eventId: string) {
    return this.events.has(`${provider}:${eventId}`);
  }
  async applyWebhookEvent(provider: string, event: BillingEvent) {
    const key = `${provider}:${event.id}`;
    if (this.events.has(key)) return;
    this.events.add(key);
    this.applied.push(event);
  }
}

export const adminPermissions = {
  ADMIN: [
    "users.read",
    "support.read",
    "announcements.write",
    "content.write",
    "feedback.read",
    "moderation.write",
    "usage.read",
    "health.read",
    "audit.read",
  ],
  SUPPORT: ["users.read", "support.read", "feedback.read", "health.read"],
  MODERATOR: ["content.write", "feedback.read", "moderation.write"],
} as const satisfies Record<AdminRole, readonly string[]>;

export type AdminPermission = (typeof adminPermissions)[AdminRole][number];

export function assertAdminPermission(role: string, permission: AdminPermission) {
  if (!(role in adminPermissions)) throw new Error("Administrative role required.");
  const permissions = adminPermissions[role as AdminRole] as readonly string[];
  if (!permissions.includes(permission)) throw new Error("Administrative permission denied.");
}

export function permissionForAdminAction(action: z.infer<typeof adminActionSchema>["action"]): AdminPermission {
  return action === "announcement.publish" ? "announcements.write" : "moderation.write";
}

export function redactUserForSupport(user: {
  id: string;
  email: string;
  name: string | null;
  role: string;
  createdAt: Date;
}) {
  return user;
}

export function safeUsageSummary(records: Array<{
  feature: string;
  totalTokens: number | null;
  status: string;
}>) {
  const summary = new Map<string, { requests: number; tokens: number; errors: number }>();
  for (const record of records) {
    const current = summary.get(record.feature) ?? { requests: 0, tokens: 0, errors: 0 };
    current.requests += 1;
    current.tokens += record.totalTokens ?? 0;
    current.errors += record.status === "success" ? 0 : 1;
    summary.set(record.feature, current);
  }
  return [...summary.entries()].map(([feature, values]) => ({ feature, ...values }));
}
