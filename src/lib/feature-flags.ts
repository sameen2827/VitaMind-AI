export const WELLNESS_FEATURES = {
  advancedDashboard: "advancedDashboard",
  habits: "habits",
  longTermGoals: "longTermGoals",
  bodyComposition: "bodyComposition",
  timeline: "timeline",
  gamificationV2: "gamificationV2",
  predictions: "predictions",
  wellnessHeatmaps: "wellnessHeatmaps",
  notificationCenter: "notificationCenter",
  healthConnectors: "healthConnectors",
  privacyCenter: "privacyCenter",
  pushNotifications: "pushNotifications",
} as const;

export type WellnessFeature = keyof typeof WELLNESS_FEATURES;
export type WellnessFeatureFlags = Readonly<Record<WellnessFeature, boolean>>;

const defaults: WellnessFeatureFlags = {
  advancedDashboard: true,
  habits: true,
  longTermGoals: true,
  bodyComposition: true,
  timeline: true,
  gamificationV2: true,
  predictions: true,
  wellnessHeatmaps: true,
  notificationCenter: true,
  healthConnectors: false,
  privacyCenter: false,
  pushNotifications: false,
};

export function wellnessFeatureFlags(env: NodeJS.ProcessEnv = process.env): WellnessFeatureFlags {
  const overrides = env.WELLNESS_FEATURE_FLAGS?.split(",").map((value) => value.trim()).filter(Boolean);
  if (!overrides?.length) return defaults;
  const enabled = new Set(overrides);
  return Object.fromEntries(
    Object.keys(defaults).map((key) => [key, enabled.has(key)]),
  ) as WellnessFeatureFlags;
}
