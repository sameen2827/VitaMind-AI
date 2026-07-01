const PAGE_TITLES: Record<string, string> = {
  dashboard: "Dashboard",
  coach: "AI Health Coach",
  achievements: "Achievements",
  challenges: "Weekly Challenges",
  analytics: "Health Analytics",
  reports: "Wellness Reports",
  tips: "Daily Tips",
  journal: "Wellness Journal",
  guides: "Wellness Guides",
  "emotion-detector": "Emotion Detection",
  "stress-relief": "Stress Relief",
  "symptom-checker": "Symptom Checker",
  medicine: "Medicine Info",
  bmi: "BMI Calculator",
  water: "Water Intake",
  sleep: "Sleep Tracker",
  weight: "Weight Tracker",
  mood: "Mood Tracker",
  diet: "Meal Planner",
  exercise: "Exercise Coach",
  grocery: "Grocery List",
  profile: "Profile Settings",
  planners: "Planners",
  trackers: "Trackers",
  calculators: "Calculators",
  wellness: "Wellness",
  settings: "Settings",
};

export function getDashboardPageTitle(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  const last = parts[parts.length - 1] ?? "dashboard";
  return PAGE_TITLES[last] ?? last.replace(/-/g, " ");
}
