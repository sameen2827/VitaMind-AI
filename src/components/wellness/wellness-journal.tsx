"use client";

import { useActionState } from "react";
import { BookOpen, Loader2 } from "lucide-react";
import { saveJournalAction } from "@/server/actions/profile";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { format } from "date-fns";

interface JournalEntry {
  id: string;
  content: string;
  mood: string | null;
  createdAt: string;
}

const MOODS = ["GREAT", "GOOD", "NEUTRAL", "LOW", "VERY_LOW"];

export function WellnessJournal({ entries }: { entries: JournalEntry[] }) {
  const [state, action, pending] = useActionState(saveJournalAction, {});

  return (
    <PageTransition className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <BookOpen className="size-6 text-violet-500" />
          Mental Wellness Journal
        </h2>
        <p className="text-sm text-muted-foreground">
          Reflect on your day — private, supportive, non-diagnostic
        </p>
      </div>

      <GlassCard className="p-6" glow>
        <form action={action} className="space-y-4">
          <Textarea
            name="content"
            placeholder="How are you feeling today? What's on your mind?"
            rows={5}
            required
          />
          <div className="flex flex-wrap gap-2">
            {MOODS.map((m) => (
              <label key={m} className="cursor-pointer">
                <input type="radio" name="mood" value={m} className="peer sr-only" />
                <span className="rounded-full border px-3 py-1 text-xs peer-checked:border-primary peer-checked:bg-primary/10">
                  {m.replace("_", " ")}
                </span>
              </label>
            ))}
          </div>
          {state.error && <p className="text-sm text-destructive">{state.error}</p>}
          {state.success && <p className="text-sm text-emerald-500">Entry saved!</p>}
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : "Save entry"}
          </Button>
        </form>
      </GlassCard>

      <div className="space-y-3">
        <h3 className="font-medium">Past entries</h3>
        {entries.length === 0 && (
          <GlassCard className="p-8 text-center text-muted-foreground">
            No entries yet. Start journaling today.
          </GlassCard>
        )}
        {entries.map((e) => (
          <GlassCard key={e.id} className="p-5">
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>{format(new Date(e.createdAt), "MMM d, yyyy h:mm a")}</span>
              {e.mood && <span className="capitalize">{e.mood.toLowerCase()}</span>}
            </div>
            <p className="text-sm leading-relaxed">{e.content}</p>
          </GlassCard>
        ))}
      </div>
    </PageTransition>
  );
}
