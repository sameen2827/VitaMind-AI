export const COACH_ALGORITHM_VERSION = "coach-v1";
export const DAILY_PROMPT_VERSION = "daily-brief-v1";
export const WEEKLY_PROMPT_VERSION = "weekly-reflection-v1";
export const NON_DIAGNOSTIC_DISCLAIMER =
  "This reflection is educational wellness guidance, not a diagnosis or medical advice. Seek a qualified clinician for health concerns.";

export interface DailyBriefContent {
  motivation: string;
  summary: string;
  meal: string;
  exercise: string;
  hydration: string;
  stress: string;
  sleep: string;
  challenge: string;
  disclaimer: string;
}

export interface DailyBriefInput {
  firstName?: string | null;
  score?: {
    score: number | null;
    confidence: number;
    hydration: number | null;
    sleep: number | null;
    activity: number | null;
    mental: number | null;
  } | null;
  healthGoals?: string[];
  dietaryRestrictions?: string[];
  activeMeal?: string | null;
  activeExercise?: string | null;
  memories?: string[];
  dailyGoals?: string[];
}

function validMetric(value: number | null | undefined) {
  return value === null || value === undefined
    ? null
    : Number.isFinite(value) && value >= 0 && value <= 100
      ? value
      : null;
}

export function generateDailyBriefContent(input: DailyBriefInput) {
  const score = validMetric(input.score?.score);
  const confidence =
    input.score &&
    Number.isFinite(input.score.confidence) &&
    input.score.confidence >= 0 &&
    input.score.confidence <= 1
      ? input.score.confidence
      : 0;
  const hasValidatedSnapshot = score !== null && confidence > 0;
  const goal = input.healthGoals?.[0] ?? input.memories?.[0];
  const name = input.firstName?.trim() || "there";
  const restrictions = input.dietaryRestrictions?.filter(Boolean) ?? [];

  const content: DailyBriefContent = {
    motivation:
      score === null
        ? `Good morning, ${name}. One intentional choice is enough to build momentum today.`
        : score >= 75
          ? `You have strong momentum, ${name}. Keep the routine simple and repeatable.`
          : `Today is a fresh data point, ${name}—focus on progress, not perfection.`,
    summary: hasValidatedSnapshot
      ? `Your validated wellness snapshot is ${Math.round(score)} with ${Math.round(confidence * 100)}% confidence. ${
          goal ? `Your current focus is ${goal}.` : "Choose one manageable wellness priority."
        }`
      : "There is not enough validated tracking data for a confident score today. This brief uses safe baseline guidance until more logs are available.",
    meal:
      input.activeMeal ??
      `Build a balanced meal around vegetables, protein, and a fiber-rich carbohydrate${
        restrictions.length ? ` while respecting ${restrictions.join(", ")}` : ""
      }.`,
    exercise:
      input.activeExercise ??
      (validMetric(input.score?.activity) !== null &&
      (validMetric(input.score?.activity) ?? 100) < 60
        ? "Try a comfortable 10–20 minute walk or mobility session and stop if you feel unwell."
        : "Choose movement you enjoy and can complete with good form; even a short session counts."),
    hydration:
      validMetric(input.score?.hydration) !== null &&
      (validMetric(input.score?.hydration) ?? 100) < 60
        ? "Keep water visible and take a few sips with each meal and activity break."
        : "Maintain steady hydration across the day; thirst, climate, and activity can change your needs.",
    stress:
      validMetric(input.score?.mental) !== null &&
      (validMetric(input.score?.mental) ?? 100) < 60
        ? "Pause for two minutes of slow breathing, then choose the smallest next task."
        : "Protect one short recovery break and notice tension before it builds.",
    sleep:
      validMetric(input.score?.sleep) !== null &&
      (validMetric(input.score?.sleep) ?? 100) < 60
        ? "Set a consistent wind-down time and reduce bright screens before bed."
        : "Support tonight's sleep with a regular bedtime and a calm, dim wind-down.",
    challenge:
      input.dailyGoals?.[0] ??
      (goal
        ? `Take one concrete five-minute action toward: ${goal}.`
        : "Complete one healthy action before lunch and record it."),
    disclaimer: NON_DIAGNOSTIC_DISCLAIMER,
  };

  return { content, fallbackUsed: !hasValidatedSnapshot };
}

export interface WeeklyReflectionInput {
  scoreValues: number[];
  hydrationValues: number[];
  sleepMinutes: number[];
  moods: number[];
  weightsKg: number[];
  completedGoals: number;
  totalGoals: number;
}

function average(values: number[]) {
  const valid = values.filter(Number.isFinite);
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
}

function trend(values: number[]) {
  if (values.length < 2) return null;
  const split = Math.ceil(values.length / 2);
  const early = average(values.slice(0, split));
  const late = average(values.slice(split));
  return early === null || late === null ? null : late - early;
}

export function generateWeeklyReflectionContent(input: WeeklyReflectionInput) {
  const scoreAverage = average(input.scoreValues);
  const scoreTrend = trend(input.scoreValues);
  const sleepAverage = average(input.sleepMinutes);
  const moodAverage = average(input.moods);
  const weightTrend =
    input.weightsKg.length > 1
      ? input.weightsKg[input.weightsKg.length - 1] - input.weightsKg[0]
      : null;
  const hydrationAverage = average(input.hydrationValues);
  const observedSignals = [
    input.scoreValues.length,
    input.hydrationValues.length,
    input.sleepMinutes.length,
    input.moods.length,
    input.weightsKg.length,
  ].reduce((sum, count) => sum + Math.min(count, 7), 0);
  const confidence = Math.min(0.95, observedSignals / 35);
  const improvements: string[] = [];
  const declines: string[] = [];

  if (scoreTrend !== null && scoreTrend >= 2) {
    improvements.push(`Wellness scores improved by about ${Math.round(scoreTrend)} points.`);
  } else if (scoreTrend !== null && scoreTrend <= -2) {
    declines.push(`Wellness scores decreased by about ${Math.abs(Math.round(scoreTrend))} points.`);
  }
  if (sleepAverage !== null && sleepAverage >= 420) {
    improvements.push(`Average logged sleep was ${(sleepAverage / 60).toFixed(1)} hours.`);
  } else if (sleepAverage !== null) {
    declines.push(`Average logged sleep was ${(sleepAverage / 60).toFixed(1)} hours, below the general seven-hour benchmark.`);
  }

  const completionRate =
    input.totalGoals > 0 ? input.completedGoals / input.totalGoals : null;
  return {
    progress:
      scoreAverage === null
        ? "There were too few validated snapshots to summarize overall progress."
        : `Average validated wellness score: ${Math.round(scoreAverage)}.`,
    improvements:
      improvements.length > 0
        ? improvements
        : ["No clear improvement trend was detectable from the available logs."],
    declines:
      declines.length > 0
        ? declines
        : ["No clear decline trend was detectable from the available logs."],
    habits: [
      completionRate === null
        ? "Goal completion data was not available."
        : `${Math.round(completionRate * 100)}% of tracked goals were completed.`,
      hydrationAverage === null
        ? "Hydration consistency could not be estimated."
        : `Average logged hydration was ${Math.round(hydrationAverage)} ml per day.`,
    ],
    mood:
      moodAverage === null
        ? "Mood data was sparse this week."
        : `Average logged mood indicator was ${moodAverage.toFixed(1)} out of 5.`,
    sleep:
      sleepAverage === null
        ? "Sleep data was sparse this week."
        : `Average logged sleep was ${(sleepAverage / 60).toFixed(1)} hours.`,
    weight:
      weightTrend === null
        ? "There was not enough weight data to estimate a trend."
        : `Logged weight changed by ${weightTrend >= 0 ? "+" : ""}${weightTrend.toFixed(1)} kg across the week.`,
    recommendations: [
      "Keep tracking at roughly the same time each day to improve trend quality.",
      declines.length
        ? "Choose one declining area and test one small, sustainable adjustment."
        : "Repeat the routines that felt easiest to sustain.",
    ],
    predictions: {
      statement:
        scoreTrend === null
          ? "There is not enough data for a directional projection."
          : `If recent routines remain similar, the next week's wellness score may ${
              scoreTrend > 1 ? "trend upward" : scoreTrend < -1 ? "trend downward" : "remain broadly stable"
            }.`,
      confidence,
      nonDiagnostic: true,
    },
    disclaimer: NON_DIAGNOSTIC_DISCLAIMER,
  };
}
