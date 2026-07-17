"use client";

import { useActionState } from "react";
import {
  createGoalAction,
  createHabitAction,
  recordGoalProgressAction,
  recordBodyCompositionAction,
  saveNotificationPreferencesAction,
} from "@/server/actions/wellness-expansion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial = {};

function State({ state }: { state: { error?: string; success?: boolean } }) {
  return (
    <p aria-live="polite" className="text-sm text-muted-foreground">
      {state.error ?? (state.success ? "Saved." : "")}
    </p>
  );
}

export function HabitForm({ timezone = "UTC" }: { timezone?: string }) {
  const [state, action, pending] = useActionState(createHabitAction, initial);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="habit-name">Habit name</Label><Input id="habit-name" name="name" required maxLength={100} /></div>
      <div>
        <Label htmlFor="habit-kind">Kind</Label>
        <select id="habit-kind" name="kind" className="h-10 w-full rounded-md border bg-background px-3">
          <option value="CUSTOM">Custom</option><option value="EXERCISE">Exercise (target count is minutes)</option>
          <option value="HYDRATION">Hydration</option><option value="SLEEP">Sleep</option><option value="MINDFULNESS">Mindfulness</option>
        </select>
      </div>
      <div>
        <Label htmlFor="habit-frequency">Schedule</Label>
        <select id="habit-frequency" name="frequency" className="h-10 w-full rounded-md border bg-background px-3">
          <option value="DAILY">Daily</option><option value="WEEKLY">Selected weekdays</option>
        </select>
      </div>
      <div><Label htmlFor="habit-target">Target count</Label><Input id="habit-target" name="targetCount" type="number" min={1} max={100} defaultValue={1} /></div>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">Weekdays (for weekly schedules)</legend>
        <div className="mt-2 flex flex-wrap gap-3">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, index) => (
            <label key={day} className="flex items-center gap-1 text-sm"><input type="checkbox" name="daysOfWeek" value={index} />{day}</label>
          ))}
        </div>
      </fieldset>
      <input type="hidden" name="timezone" value={timezone} />
      <div className="flex items-center gap-3 sm:col-span-2"><Button disabled={pending}>Create habit</Button><State state={state} /></div>
    </form>
  );
}

export function GoalForm() {
  const [state, action, pending] = useActionState(createGoalAction, initial);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="goal-title">Goal</Label><Input id="goal-title" name="title" required /></div>
      <div><Label htmlFor="goal-unit">Unit</Label><Input id="goal-unit" name="unit" placeholder="kg, km, minutes" required /></div>
      <div><Label htmlFor="goal-start">Starting value</Label><Input id="goal-start" name="startValue" type="number" step="any" required /></div>
      <div><Label htmlFor="goal-target">Target value</Label><Input id="goal-target" name="targetValue" type="number" step="any" required /></div>
      <div>
        <Label htmlFor="goal-direction">Direction</Label>
        <select id="goal-direction" name="direction" className="h-10 w-full rounded-md border bg-background px-3">
          <option value="INCREASE">Increase</option><option value="DECREASE">Decrease</option>
        </select>
      </div>
      <div><Label htmlFor="goal-date">Start date</Label><Input id="goal-date" name="startDate" type="date" required /></div>
      <div><Label htmlFor="goal-target-date">Optional target date</Label><Input id="goal-target-date" name="targetDate" type="date" /></div>
      <div className="flex items-end gap-3"><Button disabled={pending}>Create goal</Button><State state={state} /></div>
    </form>
  );
}

export function GoalProgressForm({ goalId, unit }: { goalId: string; unit: string }) {
  const action = recordGoalProgressAction.bind(null, goalId);
  return (
    <form action={async (form) => { await action(form); }} className="flex gap-2">
      <Input name="value" type="number" step="any" required aria-label={`New value in ${unit}`} />
      <Button>Record</Button>
    </form>
  );
}

export function BodyCompositionForm() {
  const [state, action, pending] = useActionState(recordBodyCompositionAction, initial);
  const fields = [
    ["weightKg", "Weight (kg)"], ["bodyFatPct", "Body fat (%)"], ["muscleMassKg", "Muscle mass (kg)"],
    ["waistCm", "Waist (cm)"], ["chestCm", "Chest (cm)"], ["hipCm", "Hip (cm)"],
    ["neckCm", "Neck (cm)"], ["armCm", "Arm (cm)"], ["heightCm", "Height for BMI (cm)"],
  ];
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([name, label]) => <div key={name}><Label htmlFor={name}>{label}</Label><Input id={name} name={name} type="number" step="0.1" /></div>)}
      <div className="flex items-end gap-3"><Button disabled={pending}>Record measurement</Button><State state={state} /></div>
    </form>
  );
}

type NotificationDefaults = {
  inAppEnabled?: boolean; pushEnabled?: boolean; emailEnabled?: boolean;
  quietHoursEnabled?: boolean; quietStart?: string | null; quietEnd?: string | null;
  timezone?: string; smartRulesEnabled?: boolean;
};

export function NotificationPreferencesForm({ defaults }: { defaults?: NotificationDefaults | null }) {
  const [state, action, pending] = useActionState(saveNotificationPreferencesAction, initial);
  return (
    <form action={action} className="space-y-5">
      <fieldset><legend className="font-medium">Channels</legend><div className="mt-2 flex flex-wrap gap-4">
        {([["inAppEnabled", "In-app"], ["pushEnabled", "Push"], ["emailEnabled", "Email"]] as const).map(([name, label]) =>
          <label key={name} className="flex items-center gap-2"><input type="checkbox" name={name} defaultChecked={defaults?.[name] ?? name === "inAppEnabled"} />{label}</label>)}
      </div></fieldset>
      <fieldset><legend className="font-medium">Quiet hours</legend><label className="mt-2 flex items-center gap-2"><input type="checkbox" name="quietHoursEnabled" defaultChecked={defaults?.quietHoursEnabled} />Enable quiet hours</label>
        <div className="mt-3 grid gap-3 sm:grid-cols-3"><Input name="quietStart" type="time" defaultValue={defaults?.quietStart ?? "22:00"} aria-label="Quiet hours start" /><Input name="quietEnd" type="time" defaultValue={defaults?.quietEnd ?? "07:00"} aria-label="Quiet hours end" /><Input name="timezone" defaultValue={defaults?.timezone ?? "UTC"} aria-label="IANA timezone" /></div>
      </fieldset>
      <fieldset><legend className="font-medium">Categories</legend><div className="mt-2 flex flex-wrap gap-4">
        {["Habits", "Goals", "Insights"].map((name) => <label key={name} className="flex items-center gap-2"><input type="checkbox" name={`category${name}`} defaultChecked />{name}</label>)}
      </div></fieldset>
      <label className="flex items-center gap-2"><input type="checkbox" name="smartRulesEnabled" defaultChecked={defaults?.smartRulesEnabled ?? true} />Generate smart reminders from active habits</label>
      <div className="flex items-center gap-3"><Button disabled={pending}>Save preferences</Button><State state={state} /></div>
    </form>
  );
}
