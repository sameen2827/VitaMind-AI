import { z } from "zod";
import { ACTIVITY_LEVELS, MOOD_LEVELS, TRACKER_LIMITS } from "./constants";

export const moodLevelSchema = z.enum(MOOD_LEVELS);
export const activityLevelSchema = z.enum(ACTIVITY_LEVELS);

export const bmiInputSchema = z.object({
  weightKg: z.coerce.number().min(TRACKER_LIMITS.weightKg.min).max(TRACKER_LIMITS.weightKg.max),
  heightCm: z.coerce.number().min(TRACKER_LIMITS.heightCm.min).max(TRACKER_LIMITS.heightCm.max),
});

export const waterLogSchema = z.object({
  amountMl: z.coerce.number().int().min(TRACKER_LIMITS.waterMl.min).max(TRACKER_LIMITS.waterMl.max),
});

export const moodLogSchema = z.object({
  mood: moodLevelSchema,
  energy: z.coerce.number().int().min(TRACKER_LIMITS.moodMetric.min).max(TRACKER_LIMITS.moodMetric.max),
  stress: z.coerce.number().int().min(TRACKER_LIMITS.moodMetric.min).max(TRACKER_LIMITS.moodMetric.max),
  journal: z.string().trim().max(10_000).optional(),
});

export type BmiInput = z.infer<typeof bmiInputSchema>;
export type MoodLogInput = z.infer<typeof moodLogSchema>;
