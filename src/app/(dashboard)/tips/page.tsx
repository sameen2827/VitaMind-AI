import { auth } from "@/lib/auth/config";
import { safeDbQuery } from "@/lib/db/safe-query";
import { generateDailyTip } from "@/server/services/ai.service";
import { GlassCard } from "@/components/shared/glass-card";
import { Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Daily Tips" };

export default async function TipsPage() {
  const session = await auth();
  const userId = session!.user!.id;

  const tip = await safeDbQuery(
    "daily-tip",
    () => generateDailyTip(userId),
    {
      id: "fallback",
      userId,
      content:
        "Take a moment to breathe deeply. Even 60 seconds of slow breathing can lower stress and help you refocus.",
      category: "mindfulness",
      generatedAt: new Date(),
      readAt: null,
    },
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Lightbulb className="size-6 text-amber-500" />
          Daily Wellness Tips
        </h2>
      </div>
      <GlassCard className="p-8" gradient glow>
        <Badge className="mb-4 capitalize">{tip.category}</Badge>
        <p className="text-lg leading-relaxed">{tip.content}</p>
        <p className="mt-6 text-xs text-muted-foreground">
          Generated {tip.generatedAt.toLocaleDateString()} · Educational guidance only
        </p>
      </GlassCard>
    </div>
  );
}
