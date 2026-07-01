import { TrackerForm } from "@/components/trackers/tracker-form";
import { logMoodAction } from "@/server/actions/trackers";
import { Label } from "@/components/ui/label";
import { PageTransition } from "@/components/shared/motion";
import { Smile } from "lucide-react";

export const metadata = { title: "Mood Tracker" };

const MOODS = [
  { value: "GREAT", emoji: "😄", label: "Great" },
  { value: "GOOD", emoji: "🙂", label: "Good" },
  { value: "NEUTRAL", emoji: "😐", label: "Neutral" },
  { value: "LOW", emoji: "😔", label: "Low" },
  { value: "VERY_LOW", emoji: "😢", label: "Very Low" },
];

export default function MoodTrackerPage() {
  return (
    <PageTransition className="mx-auto max-w-lg space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Smile className="size-6 text-amber-500" />
          Mood Tracker
        </h2>
      </div>

      <TrackerForm
        title="How are you feeling?"
        description="Log your mood to spot patterns over time"
        action={logMoodAction}
      >
        <div className="space-y-2">
          <Label>Mood</Label>
          <div className="grid grid-cols-5 gap-2">
            {MOODS.map((m) => (
              <label
                key={m.value}
                className="flex cursor-pointer flex-col items-center rounded-xl border border-input p-3 hover:bg-muted/50 has-[:checked]:border-primary has-[:checked]:bg-primary/10"
              >
                <input
                  type="radio"
                  name="mood"
                  value={m.value}
                  className="sr-only"
                  required
                  defaultChecked={m.value === "GOOD"}
                />
                <span className="text-2xl">{m.emoji}</span>
                <span className="mt-1 text-[10px]">{m.label}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="energy">Energy (1-5)</Label>
            <input id="energy" name="energy" type="range" min={1} max={5} defaultValue={3} className="w-full" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="stress">Stress (1-5)</Label>
            <input id="stress" name="stress" type="range" min={1} max={5} defaultValue={3} className="w-full" />
          </div>
        </div>
      </TrackerForm>
    </PageTransition>
  );
}
