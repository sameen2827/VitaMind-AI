import { GlassCard } from "@/components/shared/glass-card";
import { AlertTriangle } from "lucide-react";

export function DbOfflineNotice() {
  return (
    <GlassCard className="mb-6 border-amber-500/30 bg-amber-500/10 p-4">
      <div className="flex gap-3 text-sm">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-medium text-amber-700 dark:text-amber-400">
            Database temporarily unavailable
          </p>
          <p className="mt-1 text-muted-foreground">
            Wake your Neon project at console.neon.tech and restart the dev server.
            Forms may not save until the connection is restored.
          </p>
        </div>
      </div>
    </GlassCard>
  );
}
