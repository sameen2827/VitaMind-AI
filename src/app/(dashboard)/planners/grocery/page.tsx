import { auth } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { safeDbQuery } from "@/lib/db/safe-query";
import { GlassCard } from "@/components/shared/glass-card";
import { ShoppingCart } from "lucide-react";

export const metadata = { title: "Grocery List" };

export default async function GroceryPage({
  searchParams,
}: {
  searchParams: Promise<{ planId?: string }>;
}) {
  const session = await auth();
  const { planId } = await searchParams;
  const userId = session!.user!.id;

  const plan = await safeDbQuery(
    "grocery-plan",
    () =>
      planId
        ? prisma.dietPlan.findFirst({
            where: { id: planId, userId },
          })
        : prisma.dietPlan.findFirst({
            where: { userId, active: true },
            orderBy: { createdAt: "desc" },
          }),
    null,
  );

  if (!plan) {
    return (
      <GlassCard className="p-12 text-center text-muted-foreground">
        <ShoppingCart className="mx-auto mb-4 size-12 opacity-50" />
        <p>Generate a meal plan first to get your grocery list.</p>
      </GlassCard>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <ShoppingCart className="size-6 text-primary" />
          Grocery List
        </h2>
        <p className="text-sm text-muted-foreground">From: {plan.name}</p>
      </div>

      <GlassCard className="p-6" glow>
        {plan.groceryList.length === 0 ? (
          <p className="text-muted-foreground">No grocery items in this plan.</p>
        ) : (
          <ul className="space-y-3">
            {plan.groceryList.map((item, i) => (
              <li key={i} className="flex items-center gap-3 rounded-lg border p-3 text-sm">
                <input type="checkbox" className="size-4 rounded" />
                {item}
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </div>
  );
}
