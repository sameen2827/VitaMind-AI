export const MEDICAL_DISCLAIMER =
  "VitaMind AI provides educational wellness guidance only. It does not diagnose conditions, prescribe medications, or replace professional medical advice. Always consult a qualified healthcare provider for medical concerns.";

export const EMERGENCY_MESSAGE =
  "If you are experiencing a medical emergency, call your local emergency number immediately.";

export const NAV_SECTIONS = [
  {
    title: "Overview",
    items: [
      { href: "/dashboard", label: "Home", icon: "LayoutDashboard" },
      { href: "/achievements", label: "Achievements", icon: "Trophy" },
      { href: "/challenges", label: "Challenges", icon: "Target" },
      { href: "/rewards", label: "Personal Rewards", icon: "Trophy" },
    ],
  },
  {
    title: "Wellness",
    items: [
      { href: "/coach", label: "AI Coach", icon: "MessageCircle" },
      { href: "/symptom-checker", label: "Symptom Checker", icon: "Stethoscope" },
      { href: "/medicine", label: "Medicine Info", icon: "Pill" },
      { href: "/wellness/guides", label: "Wellness Guides", icon: "Flower2" },
      { href: "/wellness/emotion-detector", label: "Emotion Detection", icon: "Heart" },
      { href: "/wellness/stress-relief", label: "Stress Relief", icon: "Wind" },
      { href: "/wellness/journal", label: "Journal", icon: "BookOpen" },
      { href: "/habits", label: "Habits", icon: "Target" },
      { href: "/goals", label: "Long-term Goals", icon: "Trophy" },
      { href: "/timeline", label: "Timeline", icon: "FileText" },
    ],
  },
  {
    title: "Tools",
    items: [
      { href: "/calculators/bmi", label: "BMI Calculator", icon: "Calculator" },
      { href: "/calculators/water", label: "Water Intake", icon: "Droplets" },
    ],
  },
  {
    title: "Trackers",
    items: [
      { href: "/trackers/sleep", label: "Sleep", icon: "Moon" },
      { href: "/trackers/weight", label: "Weight", icon: "Scale" },
      { href: "/trackers/mood", label: "Mood", icon: "Smile" },
      { href: "/body-composition", label: "Body Composition", icon: "Scale" },
    ],
  },
  {
    title: "Planners",
    items: [
      { href: "/planners/diet", label: "Meal Planner", icon: "Salad" },
      { href: "/planners/exercise", label: "Exercise Coach", icon: "Dumbbell" },
      { href: "/planners/grocery", label: "Grocery List", icon: "ShoppingCart" },
    ],
  },
  {
    title: "Insights",
    items: [
      { href: "/tips", label: "Daily Tips", icon: "Lightbulb" },
      { href: "/reports", label: "Reports", icon: "FileText" },
      { href: "/analytics", label: "Analytics", icon: "BarChart3" },
      { href: "/insights", label: "Wellness Insights", icon: "BarChart3" },
    ],
  },
] as const;

export const FEATURES = [
  {
    title: "AI Health Coach",
    description: "Personalized wellness coaching with streaks, achievements, and daily motivation.",
  },
  {
    title: "Smart Meal & Exercise Plans",
    description: "Pakistani, vegetarian, weight loss, yoga, meditation — AI-generated for your goals.",
  },
  {
    title: "Gamified Wellness",
    description: "Daily goals, weekly challenges, XP, and achievements to keep you motivated.",
  },
  {
    title: "Health Analytics",
    description: "Beautiful charts, mood analytics, progress timeline, and AI-generated insights.",
  },
] as const;

export const HEALTH_GOALS_OPTIONS = [
  "Lose weight",
  "Build muscle",
  "Improve sleep",
  "Reduce stress",
  "Eat healthier",
  "Stay active",
  "Mental wellness",
  "Hydration",
] as const;
