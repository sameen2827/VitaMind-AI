import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";
import { TrackerForm } from "@/components/trackers/tracker-form";
import { logSleepAction } from "@/server/actions/trackers";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { PageTransition } from "@/components/shared/motion";
import { Moon } from "lucide-react";

export const metadata = { title: "Sleep Tracker" };

export default async function SleepTrackerPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const logs = await safeDbQuery(
    "sleep-logs",
    () =>
      prisma.sleepLog.findMany({
        where: { userId },
        orderBy: { loggedAt: "desc" },
        take: 7,
      }),
    [],
  );

  return (
    <PageTransition className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Moon className="size-6 text-violet-500" />
          Sleep Tracker
        </h2>
      </div>

      <TrackerForm
        title="Log sleep"
        description="Track your sleep patterns for better wellness insights"
        action={logSleepAction}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="bedTime">Bedtime</Label>
            <Input id="bedTime" name="bedTime" type="datetime-local" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wakeTime">Wake time</Label>
            <Input id="wakeTime" name="wakeTime" type="datetime-local" required />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="quality">Quality (1-5)</Label>
          <Input id="quality" name="quality" type="number" min={1} max={5} defaultValue={3} required />
        </div>
      </TrackerForm>

      {logs.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-medium">Recent entries</h3>
          {logs.map((log) => (
            <div key={log.id} className="glass-card rounded-xl p-4 text-sm">
              Quality: {log.quality}/5 — {log.loggedAt.toLocaleDateString()}
            </div>
          ))}
        </div>
      )}
    </PageTransition>
  );
}
