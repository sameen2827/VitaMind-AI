import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";
import { DietPlanner } from "@/components/planners/diet-planner";

export const metadata = { title: "Diet Planner" };

export default async function DietPlannerPage() {
  const session = await auth();
  const plan = await safeDbQuery(
    "diet-plan",
    () =>
      prisma.dietPlan.findFirst({
        where: { userId: session!.user!.id, active: true },
        include: { meals: true },
      }),
    null,
  );

  return <DietPlanner plan={plan} />;
}
