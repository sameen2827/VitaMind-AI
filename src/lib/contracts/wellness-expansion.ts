import { z } from "zod";

export const habitScheduleSchema = z.discriminatedUnion("frequency", [
  z.object({ frequency: z.literal("DAILY") }),
  z.object({
    frequency: z.literal("WEEKLY"),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1).max(7).transform((days) => [...new Set(days)].sort()),
  }),
]);

export const createHabitSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1_000).optional(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  kind: z.enum(["CUSTOM", "EXERCISE", "HYDRATION", "SLEEP", "MINDFULNESS"]).default("CUSTOM"),
  schedule: habitScheduleSchema,
  targetCount: z.coerce.number().int().min(1).max(100).default(1),
  timezone: z.string().trim().min(1).max(100),
});

export const completeHabitSchema = z.object({
  habitId: z.string().min(1),
  occurredAt: z.coerce.date(),
  count: z.coerce.number().int().min(1).max(100).default(1),
  idempotencyKey: z.string().min(8).max(200),
});

export const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2_000).optional(),
  unit: z.string().trim().min(1).max(30),
  direction: z.enum(["INCREASE", "DECREASE"]),
  startValue: z.coerce.number().finite(),
  targetValue: z.coerce.number().finite(),
  startDate: z.coerce.date(),
  targetDate: z.coerce.date().optional(),
  milestones: z.array(z.object({
    label: z.string().trim().min(1).max(100),
    targetValue: z.coerce.number().finite(),
  })).max(20).default([]),
}).refine((value) =>
  value.direction === "INCREASE"
    ? value.targetValue > value.startValue
    : value.targetValue < value.startValue,
{ message: "Target must move in the selected direction.", path: ["targetValue"] });

export const goalProgressSchema = z.object({
  goalId: z.string().min(1),
  value: z.coerce.number().finite(),
  measuredAt: z.coerce.date(),
  note: z.string().trim().max(1_000).optional(),
  idempotencyKey: z.string().min(8).max(200),
});

const optionalMeasurement = (min: number, max: number) =>
  z.preprocess((value) => value === "" || value == null ? undefined : value, z.coerce.number().finite().min(min).max(max).optional());

export const bodyCompositionSchema = z.object({
  measuredAt: z.coerce.date(),
  weightKg: optionalMeasurement(20, 500),
  bodyFatPct: optionalMeasurement(1, 75),
  muscleMassKg: optionalMeasurement(5, 250),
  waistCm: optionalMeasurement(20, 300),
  chestCm: optionalMeasurement(20, 300),
  hipCm: optionalMeasurement(20, 300),
  neckCm: optionalMeasurement(10, 100),
  armCm: optionalMeasurement(10, 100),
  heightCm: optionalMeasurement(50, 300),
  notes: z.string().trim().max(1_000).optional(),
}).refine((value) =>
  ["weightKg", "bodyFatPct", "muscleMassKg", "waistCm", "chestCm", "hipCm", "neckCm", "armCm"]
    .some((key) => value[key as keyof typeof value] !== undefined),
{ message: "Provide at least one body measurement." });

export const notificationPreferencesSchema = z.object({
  inAppEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  quietHoursEnabled: z.boolean(),
  quietStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  quietEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  timezone: z.string().min(1).max(100),
  smartRulesEnabled: z.boolean(),
  categories: z.record(z.string(), z.boolean()),
}).refine((value) => !value.quietHoursEnabled || (value.quietStart && value.quietEnd), {
  message: "Quiet-hour start and end are required.",
});

export const WELLNESS_PREDICTION_DISCLAIMER =
  "This is a non-diagnostic wellness estimate based only on your recorded data. It is not medical advice and cannot predict or diagnose a health condition.";

export type HabitSchedule = z.infer<typeof habitScheduleSchema>;
