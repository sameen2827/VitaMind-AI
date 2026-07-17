import { Suspense } from "react";
import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { ExercisePlanner } from "@/components/planners/exercise-planner";
import { Skeleton } from "@/components/ui/skeleton";
import { getActiveExercisePlan } from "@/application/queries/read-models";

export const metadata = { title: "Exercise Planner" };

export default async function ExercisePlannerPage() {
  const session = await auth();
  const plan = await safeDbQuery(
    "exercise-plan",
    () => getActiveExercisePlan(session!.user!.id),
    null,
  );
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <ExercisePlanner plan={plan as Parameters<typeof ExercisePlanner>[0]["plan"]} />
    </Suspense>
  );
}
