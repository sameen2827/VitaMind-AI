import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { DietPlanner } from "@/components/planners/diet-planner";
import { getActiveDietPlan } from "@/application/queries/read-models";

export const metadata = { title: "Diet Planner" };

export default async function DietPlannerPage() {
  const session = await auth();
  const plan = await safeDbQuery(
    "diet-plan",
    () => getActiveDietPlan(session!.user!.id),
    null,
  );

  return <DietPlanner plan={plan as Parameters<typeof DietPlanner>[0]["plan"]} />;
}
