export const WELLNESS_ALGORITHM_VERSION = "wellness-v1";

export type ScoreProvenance = Record<
  string,
  Array<{ sourceType: string; sourceId: string; observedAt: string; unit?: string }>
>;

export type WellnessScoreInput = {
  hydrationMl?: number | null;
  hydrationTargetMl?: number | null;
  sleepMinutes?: number | null;
  sleepQuality?: number | null;
  mood?: number | null;
  stress?: number | null;
  energy?: number | null;
  activityMinutes?: number | null;
  activityTargetMinutes?: number | null;
  nutritionPlannedMeals?: number | null;
  nutritionAdherentMeals?: number | null;
  weightTrendKgPerWeek?: number | null;
  weightObservationCount?: number;
  weightObservationSpanDays?: number;
  consistencyRatio?: number | null;
  provenance?: ScoreProvenance;
};

export type WellnessDimensions = {
  physical: number | null;
  mental: number | null;
  nutrition: number | null;
  hydration: number | null;
  sleep: number | null;
  activity: number | null;
  consistency: number | null;
};

export type WellnessScoreResult = {
  algorithmVersion: typeof WELLNESS_ALGORITHM_VERSION;
  score: number | null;
  dimensions: WellnessDimensions;
  confidence: number;
  minimumDataMet: boolean;
  missingData: { missingSignals: string[]; availablePrimarySignals: number; minimumPrimarySignals: number };
  explanation: string[];
  inputProvenance: ScoreProvenance;
};

const clamp = (value: number, min = 0, max = 100) =>
  Math.min(max, Math.max(min, value));
const rounded = (value: number) => Math.round(value * 10) / 10;
const finite = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

function mean(values: Array<number | null>, weights?: number[]) {
  const available = values
    .map((value, index) => ({ value, weight: weights?.[index] ?? 1 }))
    .filter((entry): entry is { value: number; weight: number } => finite(entry.value));
  if (!available.length) return null;
  return (
    available.reduce((sum, entry) => sum + entry.value * entry.weight, 0) /
    available.reduce((sum, entry) => sum + entry.weight, 0)
  );
}

/**
 * Deterministic educational wellness score.
 *
 * Each signal is normalized to 0..100, then available dimensions are combined
 * with their documented weights and re-normalized. Missing values are omitted,
 * never converted to zero. At least two primary signals (hydration, sleep,
 * mental, activity, nutrition) are required for an overall score.
 */
export function calculateWellnessScore(input: WellnessScoreInput): WellnessScoreResult {
  const explanation: string[] = [];

  // Hydration reaches 100% at the personalized target; extra water adds no points.
  const hydration =
    finite(input.hydrationMl) &&
    finite(input.hydrationTargetMl) &&
    input.hydrationTargetMl > 0
      ? clamp((input.hydrationMl / input.hydrationTargetMl) * 100)
      : null;

  // 7–9 hours is optimal. Short sleep scales to 7h; long sleep declines 15 points/hour.
  let sleepDuration: number | null = null;
  if (finite(input.sleepMinutes) && input.sleepMinutes >= 0) {
    const hours = input.sleepMinutes / 60;
    sleepDuration =
      hours < 7 ? clamp((hours / 7) * 100) : hours <= 9 ? 100 : clamp(100 - (hours - 9) * 15);
  }
  const sleepQuality = finite(input.sleepQuality)
    ? clamp(((input.sleepQuality - 1) / 4) * 100)
    : null;
  const sleep = mean([sleepDuration, sleepQuality], [0.75, 0.25]);

  // Mood/energy/stress use their tracker 1..5 scales; stress is inverted.
  const moodScore = finite(input.mood) ? clamp(((input.mood - 1) / 4) * 100) : null;
  const stressScore = finite(input.stress) ? clamp(((5 - input.stress) / 4) * 100) : null;
  const mental = mean([moodScore, stressScore], [0.6, 0.4]);
  const energyScore = finite(input.energy) ? clamp(((input.energy - 1) / 4) * 100) : null;

  // Activity and nutrition are adherence ratios, capped at target rather than penalizing excess.
  const activity =
    finite(input.activityMinutes) &&
    finite(input.activityTargetMinutes) &&
    input.activityTargetMinutes > 0
      ? clamp((input.activityMinutes / input.activityTargetMinutes) * 100)
      : null;
  const nutrition =
    finite(input.nutritionPlannedMeals) &&
    input.nutritionPlannedMeals > 0 &&
    finite(input.nutritionAdherentMeals)
      ? clamp((input.nutritionAdherentMeals / input.nutritionPlannedMeals) * 100)
      : null;
  const consistency = finite(input.consistencyRatio)
    ? clamp(input.consistencyRatio * 100)
    : null;

  // Weight contributes only with >=3 observations spanning >=7 days.
  const weightEligible =
    finite(input.weightTrendKgPerWeek) &&
    (input.weightObservationCount ?? 0) >= 3 &&
    (input.weightObservationSpanDays ?? 0) >= 7;
  const weightStability = weightEligible
    ? clamp(100 - Math.abs(input.weightTrendKgPerWeek!) * 20)
    : null;
  const physical = mean([energyScore, weightStability], [0.7, 0.3]);

  const rawDimensions: WellnessDimensions = {
    physical,
    mental,
    nutrition,
    hydration,
    sleep,
    activity,
    consistency,
  };
  const dimensions = Object.fromEntries(
    Object.entries(rawDimensions).map(([key, value]) => [
      key,
      finite(value) ? rounded(value) : null,
    ]),
  ) as WellnessDimensions;

  const primary = [hydration, sleep, mental, activity, nutrition];
  const availablePrimarySignals = primary.filter(finite).length;
  const minimumDataMet = availablePrimarySignals >= 2;
  const weights: Record<keyof WellnessDimensions, number> = {
    physical: 0.15,
    mental: 0.2,
    nutrition: 0.15,
    hydration: 0.15,
    sleep: 0.15,
    activity: 0.1,
    consistency: 0.1,
  };
  const availableDimensions = Object.entries(dimensions).filter(
    (entry): entry is [keyof WellnessDimensions, number] => finite(entry[1]),
  );
  const weightTotal = availableDimensions.reduce((sum, [key]) => sum + weights[key], 0);
  const score =
    minimumDataMet && weightTotal > 0
      ? rounded(
          availableDimensions.reduce(
            (sum, [key, value]) => sum + value * weights[key],
            0,
          ) / weightTotal,
        )
      : null;

  const allSignals = [
    ["hydration", hydration],
    ["sleep", sleep],
    ["mental", mental],
    ["activity", activity],
    ["nutrition", nutrition],
    ["physical", physical],
    ["consistency", consistency],
  ] as const;
  const missingSignals = allSignals.filter(([, value]) => !finite(value)).map(([name]) => name);
  const coverage = availableDimensions.reduce((sum, [key]) => sum + weights[key], 0);
  const provenanceCount = Object.values(input.provenance ?? {}).reduce(
    (sum, sources) => sum + sources.length,
    0,
  );
  const confidence = rounded(
    clamp(coverage * (0.7 + Math.min(provenanceCount / 5, 0.3)), 0, 1),
  );

  if (!minimumDataMet) {
    explanation.push(
      `No overall score: ${availablePrimarySignals} of 2 required primary signals are available.`,
    );
  } else {
    explanation.push(
      `Overall score uses ${availableDimensions.length} available dimensions; missing dimensions were excluded and weights re-normalized.`,
    );
  }
  for (const [name, value] of availableDimensions) {
    explanation.push(`${name}: ${value}/100 (${Math.round(weights[name] * 100)}% base weight).`);
  }
  if (finite(input.weightTrendKgPerWeek) && !weightEligible) {
    explanation.push("Weight trend excluded: at least 3 observations spanning 7 days are required.");
  }

  return {
    algorithmVersion: WELLNESS_ALGORITHM_VERSION,
    score,
    dimensions,
    confidence,
    minimumDataMet,
    missingData: { missingSignals, availablePrimarySignals, minimumPrimarySignals: 2 },
    explanation,
    inputProvenance: input.provenance ?? {},
  };
}
