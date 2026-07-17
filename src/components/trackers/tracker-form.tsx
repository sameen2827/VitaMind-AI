"use client";

import { useActionState } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/shared/glass-card";
import type { ActionState } from "@/server/actions/trackers";

interface TrackerFormProps {
  title: string;
  description: string;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
}

export function TrackerForm({ title, description, action, children }: TrackerFormProps) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <GlassCard className="p-4 sm:p-6" glow>
      <h3 className="text-base font-semibold sm:text-lg">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>

      <form action={formAction} className="mt-5 space-y-5 sm:mt-6">
        {children}

        {state.error && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {state.error}
          </p>
        )}

        {state.success && (
          <p className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600">
            <CheckCircle2 className="size-4" /> Saved successfully!
          </p>
        )}

        <Button type="submit" className="w-full sm:w-auto" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="animate-spin" /> Saving...
            </>
          ) : (
            "Save entry"
          )}
        </Button>
      </form>
    </GlassCard>
  );
}
