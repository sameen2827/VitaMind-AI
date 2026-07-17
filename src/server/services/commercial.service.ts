import { prisma } from "@/lib/db/prisma";
import type { FeatureKey, PlanKey } from "@/lib/contracts/commercial-social";
import type { EntitlementSource } from "@/application/commercial/entitlements";
import { plans } from "@/application/commercial/entitlements";
import type { BillingProjection, BillingEvent } from "@/application/commercial/billing-admin";

export const prismaEntitlements: EntitlementSource = {
  async planFor(userId) {
    const subscription = await prisma.subscription.findFirst({
      where: { userId, status: { in: ["ACTIVE", "TRIALING"] } },
      orderBy: { updatedAt: "desc" },
      select: { plan: true },
    });
    const selectedPlan = subscription?.plan;
    return (selectedPlan && selectedPlan in plans ? selectedPlan : "FREE") as PlanKey;
  },
  async overrideFor(userId, feature) {
    const override = await prisma.entitlementOverride.findUnique({
      where: { userId_feature: { userId, feature } },
      select: { enabled: true, expiresAt: true },
    });
    if (!override || (override.expiresAt && override.expiresAt <= new Date())) return null;
    return override.enabled;
  },
  async usageFor(userId, feature, periodKey) {
    return (await prisma.featureUsage.findUnique({
      where: { userId_feature_periodKey: { userId, feature, periodKey } },
      select: { quantity: true },
    }))?.quantity ?? 0;
  },
  async incrementUsage(userId, feature, periodKey) {
    await prisma.featureUsage.upsert({
      where: { userId_feature_periodKey: { userId, feature, periodKey } },
      create: { userId, feature, periodKey, quantity: 1 },
      update: { quantity: { increment: 1 } },
    });
  },
};

export const prismaBillingProjection: BillingProjection = {
  async hasWebhookEvent(provider, eventId) {
    return Boolean(await prisma.billingWebhookEvent.findUnique({
      where: { provider_providerId: { provider, providerId: eventId } },
      select: { id: true },
    }));
  },
  async applyWebhookEvent(provider: string, event: BillingEvent) {
    await prisma.$transaction(async (tx) => {
      const created = await tx.billingWebhookEvent.createMany({
        data: [{
          provider,
          providerId: event.id,
          type: event.type,
          payload: event,
          occurredAt: new Date(event.occurredAt),
        }],
        skipDuplicates: true,
      });
      if (created.count === 0) return;
      await tx.billingCustomer.upsert({
        where: { userId: event.userId },
        create: { userId: event.userId, provider, providerCustomerId: event.customerId },
        update: { provider, providerCustomerId: event.customerId },
      });
      await tx.subscription.upsert({
        where: {
          provider_providerSubscriptionId: {
            provider,
            providerSubscriptionId: event.subscriptionId,
          },
        },
        create: {
          userId: event.userId,
          provider,
          providerSubscriptionId: event.subscriptionId,
          plan: event.plan,
          status: event.status,
          currentPeriodEnd: event.periodEndsAt ? new Date(event.periodEndsAt) : null,
        },
        update: {
          plan: event.plan,
          status: event.status,
          currentPeriodEnd: event.periodEndsAt ? new Date(event.periodEndsAt) : null,
        },
      });
      await tx.billingWebhookEvent.update({
        where: { provider_providerId: { provider, providerId: event.id } },
        data: { status: "PROCESSED", processedAt: new Date() },
      });
    });
  },
};

export async function billingSummary(userId: string) {
  const plan = await prismaEntitlements.planFor(userId);
  const subscription = await prisma.subscription.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
  const periodKey = new Date().toISOString().slice(0, 7);
  const usage = await prisma.featureUsage.findMany({ where: { userId, periodKey } });
  const usageMap = new Map(usage.map((row) => [row.feature, row.quantity]));
  const features = Object.keys(plans[plan].limits) as FeatureKey[];
  return {
    plan,
    status: subscription?.status ?? "NONE",
    provider: subscription?.provider ?? null,
    renewsAt: subscription?.currentPeriodEnd?.toISOString() ?? null,
    entitlements: features.map((feature) => ({
      feature,
      enabled: true,
      limit: plans[plan].limits[feature] ?? null,
      used: usageMap.get(feature) ?? 0,
      periodEndsAt: null,
      reason: "plan" as const,
    })),
  };
}
