export const MOOD_LEVELS = [
  "GREAT",
  "GOOD",
  "NEUTRAL",
  "LOW",
  "VERY_LOW",
] as const;

export const ACTIVITY_LEVELS = [
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
] as const;

export const TRACKER_LIMITS = {
  sleepQuality: { min: 1, max: 5 },
  weightKg: { min: 20, max: 500 },
  bodyFatPercent: { min: 0, max: 100 },
  moodMetric: { min: 1, max: 5 },
  waterMl: { min: 50, max: 5000 },
  heightCm: { min: 50, max: 300 },
} as const;

export const DEFAULT_DAILY_GOALS = {
  waterMl: 2500,
  sleepHours: 8,
  exerciseMinutes: 30,
} as const;
