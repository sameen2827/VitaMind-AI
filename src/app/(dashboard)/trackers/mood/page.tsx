import { TrackerForm } from "@/components/trackers/tracker-form";
import { MoodInputs } from "@/components/trackers/mood-inputs";
import { logMoodAction } from "@/server/actions/trackers";
import { PageTransition } from "@/components/shared/motion";
import { Smile } from "lucide-react";

export const metadata = { title: "Mood Tracker" };

export default function MoodTrackerPage() {
  return (
    <PageTransition className="mx-auto w-full max-w-3xl space-y-5 sm:space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-amber-500/10">
            <Smile className="size-5 text-amber-500" />
          </span>
          Mood Tracker
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A quick daily check-in helps reveal patterns in mood, energy, and stress.
        </p>
      </div>

      <TrackerForm
        title="How are you feeling?"
        description="Choose the options that best match how you feel right now."
        action={logMoodAction}
      >
        <MoodInputs />
      </TrackerForm>
    </PageTransition>
  );
}
