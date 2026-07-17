"use client";

import { useState } from "react";
import { BatteryMedium, Brain, MessageSquareText } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const MOODS = [
  { value: "GREAT", emoji: "😄", label: "Great" },
  { value: "GOOD", emoji: "🙂", label: "Good" },
  { value: "NEUTRAL", emoji: "😐", label: "Neutral" },
  { value: "LOW", emoji: "😔", label: "Low" },
  { value: "VERY_LOW", emoji: "😢", label: "Very low" },
] as const;

function levelLabel(value: number, type: "energy" | "stress") {
  if (type === "energy") {
    return ["Very low", "Low", "Balanced", "High", "Energized"][value - 1];
  }
  return ["Very calm", "Calm", "Moderate", "High", "Very high"][value - 1];
}

export function MoodInputs() {
  const [mood, setMood] = useState("GOOD");
  const [energy, setEnergy] = useState(3);
  const [stress, setStress] = useState(3);

  return (
    <>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Choose your mood</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {MOODS.map((item) => {
            const selected = mood === item.value;
            return (
              <label
                key={item.value}
                className={cn(
                  "flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-2xl border p-2 text-center transition-all",
                  selected
                    ? "border-primary bg-primary/10 shadow-sm shadow-primary/10"
                    : "border-border/70 bg-background/30 hover:border-primary/30 hover:bg-muted/40",
                )}
              >
                <input
                  type="radio"
                  name="mood"
                  value={item.value}
                  checked={selected}
                  onChange={() => setMood(item.value)}
                  className="sr-only"
                  required
                />
                <span className="text-2xl" aria-hidden="true">
                  {item.emoji}
                </span>
                <span
                  className={cn(
                    "mt-1 text-[11px] font-medium",
                    selected ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {item.label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border/70 bg-background/30 p-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Label htmlFor="energy" className="flex items-center gap-2">
              <BatteryMedium className="size-4 text-emerald-500" />
              Energy
            </Label>
            <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-500">
              {energy}/5 · {levelLabel(energy, "energy")}
            </span>
          </div>
          <input
            id="energy"
            name="energy"
            type="range"
            min={1}
            max={5}
            value={energy}
            onChange={(event) => setEnergy(Number(event.target.value))}
            className="w-full accent-emerald-500"
          />
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>Low</span>
            <span>High</span>
          </div>
        </div>

        <div className="rounded-2xl border border-border/70 bg-background/30 p-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Label htmlFor="stress" className="flex items-center gap-2">
              <Brain className="size-4 text-amber-500" />
              Stress
            </Label>
            <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-500">
              {stress}/5 · {levelLabel(stress, "stress")}
            </span>
          </div>
          <input
            id="stress"
            name="stress"
            type="range"
            min={1}
            max={5}
            value={stress}
            onChange={(event) => setStress(Number(event.target.value))}
            className="w-full accent-amber-500"
          />
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>Calm</span>
            <span>Stressed</span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="journal" className="flex items-center gap-2">
          <MessageSquareText className="size-4 text-violet-500" />
          What influenced your mood? <span className="text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="journal"
          name="journal"
          rows={3}
          maxLength={1000}
          placeholder="A short note can help you recognize patterns over time..."
          className="min-h-24 resize-y"
        />
      </div>
    </>
  );
}
