import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";
import { calculateWaterGoalAction } from "@/server/actions/trackers";
import { WaterTracker } from "@/components/calculators/water-tracker";
import { subDays } from "date-fns";

export const metadata = { title: "Water Intake" };

export default async function WaterPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const [profile, weightLog, waterLogs] = await Promise.all([
    safeDbQuery("water-profile", () => prisma.profile.findUnique({ where: { userId } }), null),
    safeDbQuery(
      "water-weight",
      () => prisma.weightLog.findFirst({ where: { userId }, orderBy: { loggedAt: "desc" } }),
      null,
    ),
    safeDbQuery(
      "water-logs",
      () =>
        prisma.waterLog.findMany({
          where: { userId, loggedAt: { gte: subDays(new Date(), 1) } },
        }),
      [],
    ),
  ]);

  const goal = await calculateWaterGoalAction(
    weightLog?.weightKg ?? 70,
    profile?.activityLevel ?? "moderate",
  );
  const today = waterLogs.reduce((a, l) => a + l.amountMl, 0);

  return <WaterTracker goal={goal} today={today} />;
}
