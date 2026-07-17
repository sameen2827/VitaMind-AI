import type { FeatureKey, PlanKey } from "@/lib/contracts/commercial-social";

export type FeatureFlags = Readonly<Record<FeatureKey, boolean>>;

const externalFeatures = new Set<FeatureKey>([
  "billing",
  "foodRecognition",
  "barcodeLookup",
  "voiceCoach",
  "voiceEmotion",
]);

const keys: FeatureKey[] = [
  "billing",
  "foodRecognition",
  "barcodeLookup",
  "voiceCoach",
  "voiceEmotion",
  "social",
  "leaderboard",
  "adminConsole",
];

function readBoolean(value: string | undefined, fallback: boolean) {
  if (value === undefined) return fallback;
  return value === "1" || value.toLowerCase() === "true";
}

export function getFeatureFlags(env: NodeJS.ProcessEnv = process.env): FeatureFlags {
  const production = env.NODE_ENV === "production";
  return Object.fromEntries(
    keys.map((feature) => {
      const envKey = `FEATURE_${feature.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}`;
      const safeDevelopmentDefault = !production && !externalFeatures.has(feature);
      return [feature, readBoolean(env[envKey], safeDevelopmentDefault)];
    }),
  ) as FeatureFlags;
}

export interface PlanDefinition {
  key: PlanKey;
  limits: Partial<Record<FeatureKey, number | null>>;
}

export const plans: Record<PlanKey, PlanDefinition> = {
  FREE: {
    key: "FREE",
    limits: { social: 30, leaderboard: 1 },
  },
  PLUS: {
    key: "PLUS",
    limits: {
      foodRecognition: 30,
      barcodeLookup: 100,
      voiceCoach: 60,
      social: 200,
      leaderboard: 1,
    },
  },
  PRO: {
    key: "PRO",
    limits: {
      foodRecognition: 200,
      barcodeLookup: 1_000,
      voiceCoach: 500,
      voiceEmotion: 100,
      social: null,
      leaderboard: 1,
    },
  },
};

export interface EntitlementSource {
  planFor(userId: string): Promise<PlanKey>;
  overrideFor(userId: string, feature: FeatureKey): Promise<boolean | null>;
  usageFor(userId: string, feature: FeatureKey, periodKey: string): Promise<number>;
  incrementUsage(userId: string, feature: FeatureKey, periodKey: string): Promise<void>;
}

export interface AccessDecision {
  allowed: boolean;
  feature: FeatureKey;
  plan: PlanKey;
  limit: number | null;
  used: number;
  periodKey: string;
  reason: "allowed" | "flag-disabled" | "not-entitled" | "limit-reached";
  degraded: boolean;
}

export function monthlyPeriodKey(now = new Date()) {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function decideFeatureAccess(
  source: EntitlementSource,
  userId: string,
  feature: FeatureKey,
  options: { flags?: FeatureFlags; now?: Date } = {},
): Promise<AccessDecision> {
  const flags = options.flags ?? getFeatureFlags();
  const plan = await source.planFor(userId);
  const periodKey = monthlyPeriodKey(options.now);
  if (!flags[feature]) {
    return { allowed: false, feature, plan, limit: null, used: 0, periodKey, reason: "flag-disabled", degraded: process.env.NODE_ENV !== "production" };
  }
  const override = await source.overrideFor(userId, feature);
  const configured = plans[plan].limits[feature];
  if (override === false || (override !== true && configured === undefined)) {
    return { allowed: false, feature, plan, limit: null, used: 0, periodKey, reason: "not-entitled", degraded: false };
  }
  const limit = configured ?? null;
  const used = await source.usageFor(userId, feature, periodKey);
  if (limit !== null && used >= limit) {
    return { allowed: false, feature, plan, limit, used, periodKey, reason: "limit-reached", degraded: false };
  }
  return { allowed: true, feature, plan, limit, used, periodKey, reason: "allowed", degraded: false };
}

export async function consumeFeature(
  source: EntitlementSource,
  userId: string,
  feature: FeatureKey,
  options?: { flags?: FeatureFlags; now?: Date },
) {
  const decision = await decideFeatureAccess(source, userId, feature, options);
  if (!decision.allowed) throw new FeatureAccessError(decision);
  await source.incrementUsage(userId, feature, decision.periodKey);
  return { ...decision, used: decision.used + 1 };
}

export class FeatureAccessError extends Error {
  constructor(public readonly decision: AccessDecision) {
    super(`Feature ${decision.feature} unavailable: ${decision.reason}`);
    this.name = "FeatureAccessError";
  }
}

export class MemoryEntitlementSource implements EntitlementSource {
  private usage = new Map<string, number>();
  constructor(
    private readonly plan: PlanKey = "FREE",
    private readonly overrides: Partial<Record<FeatureKey, boolean>> = {},
  ) {}
  async planFor() { return this.plan; }
  async overrideFor(_userId: string, feature: FeatureKey) { return this.overrides[feature] ?? null; }
  async usageFor(userId: string, feature: FeatureKey, periodKey: string) {
    return this.usage.get(`${userId}:${feature}:${periodKey}`) ?? 0;
  }
  async incrementUsage(userId: string, feature: FeatureKey, periodKey: string) {
    const key = `${userId}:${feature}:${periodKey}`;
    this.usage.set(key, (this.usage.get(key) ?? 0) + 1);
  }
}
