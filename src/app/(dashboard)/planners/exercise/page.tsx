import { Suspense } from "react";
import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";import { ExercisePlanner } from "@/components/planners/exercise-planner";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Exercise Planner" };

export default async function ExercisePlannerPage() {
  const session = await auth();
  const plan = await safeDbQuery(
    "exercise-plan",
    () =>
      prisma.exercisePlan.findFirst({
        where: { userId: session!.user!.id, active: true },
        include: { workouts: true },
      }),
    null,
  );
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <ExercisePlanner plan={plan} />
    </Suspense>
  );
}
