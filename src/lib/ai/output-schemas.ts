import { z } from "zod";

const safeText = z.string().trim().min(1).max(2_000);
const safeList = z.array(safeText).max(20);

export const symptomAnalysisSchema = z.object({
  overview: safeText,
  generalFactors: safeList,
  selfCare: safeList,
  seekCare: safeList,
  urgentSigns: safeList,
});

export const emotionAnalysisSchema = z.object({
  primaryEmotion: safeText.max(100),
  secondaryEmotions: safeList.max(5),
  stressLevel: z.number().int().min(1).max(10),
  energyLevel: z.number().int().min(1).max(10),
  summary: safeText,
  stressReliefTips: safeList,
  guidelines: safeList,
  recommendedActions: safeList,
});

const mealSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  mealType: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]),
  description: safeText,
  calories: z.number().int().min(0).max(10_000).optional(),
});

export const dietPlanOutputSchema = z.object({
  name: safeText.max(200),
  targetCalories: z.number().int().min(500).max(10_000).optional(),
  groceryList: safeList.max(100),
  meals: z.array(mealSchema).min(1).max(100),
});

const workoutSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  exercise: safeText.max(300),
  sets: z.number().int().min(1).max(100).optional(),
  reps: z.number().int().min(1).max(1_000).optional(),
  durationMin: z.number().int().min(1).max(1_440).optional(),
});

export const exercisePlanOutputSchema = z.object({
  name: safeText.max(200),
  goal: safeText.max(500),
  difficulty: safeText.max(100),
  guide: safeText.optional(),
  workouts: z.array(workoutSchema).min(1).max(100),
});

export type SymptomAnalysis = z.infer<typeof symptomAnalysisSchema>;
