export interface EmotionAnalysis {
  primaryEmotion: string;
  secondaryEmotions: string[];
  stressLevel: number;
  energyLevel: number;
  summary: string;
  stressReliefTips: string[];
  guidelines: string[];
  recommendedActions: string[];
}

const KEYWORD_EMOTIONS: Array<{ words: string[]; emotion: string }> = [
  { words: ["anxious", "anxiety", "worried", "nervous", "panic"], emotion: "anxious" },
  { words: ["sad", "down", "depressed", "lonely", "hopeless"], emotion: "sad" },
  { words: ["angry", "frustrated", "irritated", "mad"], emotion: "frustrated" },
  { words: ["overwhelmed", "stressed", "pressure", "burned out", "burnt out"], emotion: "overwhelmed" },
  { words: ["tired", "exhausted", "drained", "fatigue"], emotion: "tired" },
  { words: ["happy", "good", "great", "calm", "peaceful", "relaxed"], emotion: "calm" },
];

export function detectEmotionFallback(text: string): EmotionAnalysis {
  const lower = text.toLowerCase();
  const matched = KEYWORD_EMOTIONS.filter((k) =>
    k.words.some((w) => lower.includes(w)),
  );

  const primaryEmotion = matched[0]?.emotion ?? "mixed";
  const secondaryEmotions = matched.slice(1, 3).map((m) => m.emotion);
  const stressLevel = lower.match(/stress|overwhelm|anxious|panic|pressure/)
    ? 7
    : lower.match(/sad|tired|exhausted/)
      ? 6
      : 4;

  return {
    primaryEmotion,
    secondaryEmotions,
    stressLevel,
    energyLevel: lower.match(/tired|exhausted|drained/) ? 3 : 5,
    summary:
      "Based on what you shared, it sounds like you're carrying some emotional weight right now. Noticing how you feel is an important first step toward caring for yourself.",
    stressReliefTips: [
      "Try box breathing: inhale 4 seconds, hold 4, exhale 4, hold 4 — repeat 4 times.",
      "Step away for a 5-minute walk or stretch to reset your nervous system.",
      "Write down the top 3 things on your mind — getting them out of your head can reduce overwhelm.",
      "Drink a glass of water and unclench your jaw and shoulders.",
    ],
    guidelines: [
      "Aim for 7–9 hours of sleep on a consistent schedule.",
      "Limit caffeine late in the day if you feel wired or anxious.",
      "Talk to someone you trust — connection helps regulate stress.",
      "Practice 10 minutes of mindfulness or gentle movement daily.",
    ],
    recommendedActions: [
      "Breathing exercise (4-7-8 technique)",
      "Short walk outdoors",
      "Journal your thoughts",
      "Talk to AI Coach for personalized support",
    ],
  };
}

export const STRESS_RELIEF_GUIDELINES = [
  {
    id: "breathing",
    title: "Breathing Techniques",
    icon: "Wind",
    summary: "Calm your nervous system in minutes with controlled breathing.",
    steps: [
      "4-7-8 breathing: Inhale 4s → hold 7s → exhale 8s. Repeat 4 cycles.",
      "Box breathing: Inhale 4s → hold 4s → exhale 4s → hold 4s.",
      "Diaphragmatic breathing: Hand on belly, breathe so the belly rises, not the chest.",
    ],
    whenToUse: "Before meetings, after conflict, or when you feel your heart racing.",
  },
  {
    id: "grounding",
    title: "Grounding (5-4-3-2-1)",
    icon: "Brain",
    summary: "Pull attention back to the present when thoughts spiral.",
    steps: [
      "Name 5 things you can see.",
      "Name 4 things you can touch.",
      "Name 3 things you can hear.",
      "Name 2 things you can smell.",
      "Name 1 thing you can taste.",
    ],
    whenToUse: "During anxiety spikes, overwhelm, or racing thoughts.",
  },
  {
    id: "movement",
    title: "Movement & Release",
    icon: "Activity",
    summary: "Physical activity burns stress hormones and lifts mood.",
    steps: [
      "10-minute brisk walk — preferably outdoors.",
      "Gentle neck, shoulder, and hip stretches.",
      "Shake out arms and legs for 30 seconds to discharge tension.",
      "Try a short yoga flow focusing on slow breath.",
    ],
    whenToUse: "When you feel restless, tense, or stuck at a desk.",
  },
  {
    id: "mindfulness",
    title: "Mindfulness & Meditation",
    icon: "Flower2",
    summary: "Train attention away from worry loops.",
    steps: [
      "Sit comfortably. Focus on breath for 5 minutes.",
      "When the mind wanders, gently return to the breath — no judgment.",
      "Body scan: notice tension from toes to head and soften each area.",
      "Use a guided meditation app or VitaMind's meditation exercise plan.",
    ],
    whenToUse: "Daily practice, or during quiet moments morning/evening.",
  },
  {
    id: "sleep",
    title: "Sleep & Recovery",
    icon: "Moon",
    summary: "Poor sleep amplifies stress — protect your rest.",
    steps: [
      "Same bedtime and wake time every day (±30 min).",
      "No screens 30–60 minutes before bed.",
      "Cool, dark room; avoid heavy meals and caffeine after 2pm.",
      "Wind down with reading, stretching, or light breathing.",
    ],
    whenToUse: "Every night — sleep is foundational stress recovery.",
  },
  {
    id: "social",
    title: "Connection & Boundaries",
    icon: "Heart",
    summary: "Relationships affect stress — nurture support, limit drain.",
    steps: [
      "Reach out to one supportive person today.",
      "Say no to one non-essential commitment this week.",
      "Schedule worry time (15 min) instead of all-day rumination.",
      "Seek professional help if stress feels unmanageable for 2+ weeks.",
    ],
    whenToUse: "When isolated, overloaded, or emotionally exhausted.",
  },
] as const;
