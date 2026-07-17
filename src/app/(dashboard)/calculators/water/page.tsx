import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { calculateWaterGoalAction } from "@/server/actions/trackers";
import { WaterTracker } from "@/components/calculators/water-tracker";
import { subDays } from "date-fns";
import {
  getProfileReadModel,
  getRecentWeight,
  getWaterSince,
} from "@/application/queries/read-models";

export const metadata = { title: "Water Intake" };

export default async function WaterPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const [account, weightLogs, waterLogs] = await Promise.all([
    safeDbQuery("water-profile", () => getProfileReadModel(userId), null),
    safeDbQuery(
      "water-weight",
      () => getRecentWeight(userId, 1),
      [],
    ),
    safeDbQuery(
      "water-logs",
      () => getWaterSince(userId, subDays(new Date(), 1)),
      [],
    ),
  ]);

  const goal = await calculateWaterGoalAction(
    weightLogs[0]?.weightKg ?? 70,
    account?.profile?.activityLevel ?? "moderate",
  );
  const today = waterLogs.reduce((a, l) => a + l.amountMl, 0);

  return <WaterTracker goal={goal} today={today} />;
}
