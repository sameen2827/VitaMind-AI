import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";
import { TrackerForm } from "@/components/trackers/tracker-form";
import { logWeightAction } from "@/server/actions/trackers";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { PageTransition } from "@/components/shared/motion";
import { Scale } from "lucide-react";
import { ChartWrapper } from "@/components/analytics/chart-wrapper";
import { format } from "date-fns";

export const metadata = { title: "Weight Tracker" };

export default async function WeightTrackerPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const logs = await safeDbQuery(
    "weight-logs",
    () =>
      prisma.weightLog.findMany({
        where: { userId },
        orderBy: { loggedAt: "asc" },
        take: 30,
      }),
    [],
  );

  const labels = logs.map((l) => format(l.loggedAt, "MMM d"));
  const data = logs.map((l) => l.weightKg);

  return (
    <PageTransition className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Scale className="size-6 text-cyan-500" />
          Weight Tracker
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <TrackerForm
          title="Log weight"
          description="Track your weight over time"
          action={logWeightAction}
        >
          <div className="space-y-2">
            <Label htmlFor="weightKg">Weight (kg)</Label>
            <Input id="weightKg" name="weightKg" type="number" step="0.1" min={20} max={500} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bodyFatPct">Body fat % (optional)</Label>
            <Input id="bodyFatPct" name="bodyFatPct" type="number" step="0.1" min={0} max={100} />
          </div>
        </TrackerForm>

        {data.length > 0 && (
          <ChartWrapper title="Weight trend" type="line" labels={labels} data={data} color="#06b6d4" />
        )}
      </div>
    </PageTransition>
  );
}
