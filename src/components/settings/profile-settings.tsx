"use client";

import { useActionState } from "react";
import { Loader2, User, Save } from "lucide-react";
import { updateProfileAction } from "@/server/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { ProfileCompletion } from "@/components/dashboard/profile-completion";
import { HEALTH_GOALS_OPTIONS } from "@/lib/constants";

interface ProfileData {
  name: string | null;
  email: string | null;
  heightCm: number | null;
  weightKg: number | null;
  targetWeightKg: number | null;
  gender: string | null;
  activityLevel: string | null;
  healthGoals: string[];
  bio: string | null;
  dietaryRestrictions: string[];
  profileCompletion: number;
}

export function ProfileSettings({ data }: { data: ProfileData }) {
  const [state, action, pending] = useActionState(updateProfileAction, {});

  return (
    <PageTransition className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <User className="size-6 text-primary" />
          Health Profile
        </h2>
      </div>

      <ProfileCompletion percent={data.profileCompletion} />

      <GlassCard className="p-6" glow>
        <form action={action} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" name="name" defaultValue={data.name ?? ""} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={data.email ?? ""} disabled />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="heightCm">Height (cm)</Label>
              <Input id="heightCm" name="heightCm" type="number" defaultValue={data.heightCm ?? ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="weightKg">Weight (kg)</Label>
              <Input id="weightKg" name="weightKg" type="number" step="0.1" defaultValue={data.weightKg ?? ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="targetWeightKg">Target weight (kg)</Label>
              <Input id="targetWeightKg" name="targetWeightKg" type="number" step="0.1" defaultValue={data.targetWeightKg ?? ""} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="gender">Gender</Label>
              <select id="gender" name="gender" defaultValue={data.gender ?? ""} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="activityLevel">Activity level</Label>
              <select id="activityLevel" name="activityLevel" defaultValue={data.activityLevel ?? "moderate"} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="sedentary">Sedentary</option>
                <option value="light">Light</option>
                <option value="moderate">Moderate</option>
                <option value="active">Active</option>
                <option value="very_active">Very active</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Health goals</Label>
            <div className="grid grid-cols-2 gap-2">
              {HEALTH_GOALS_OPTIONS.map((goal) => (
                <label key={goal} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm">
                  <input type="checkbox" name="healthGoals" value={goal} defaultChecked={data.healthGoals.includes(goal)} />
                  {goal}
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea id="bio" name="bio" defaultValue={data.bio ?? ""} rows={3} placeholder="Tell us about your wellness journey..." />
          </div>

          {state.error && <p className="text-sm text-destructive">{state.error}</p>}
          {state.success && <p className="text-sm text-emerald-500">Profile updated!</p>}

          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <><Save className="size-4" /> Save profile</>}
          </Button>
        </form>
      </GlassCard>
    </PageTransition>
  );
}
