import { cn } from "@/lib/utils";

type Rollup = {
  localDate: Date | string;
  activityCount: number;
  completedCount: number;
  scheduledCount: number;
  completionPct: number;
};

export function ActivityHeatmap({ rollups, period = "month" }: { rollups: Rollup[]; period?: "week" | "month" | "year" }) {
  const limit = period === "week" ? 7 : period === "month" ? 35 : 365;
  const days = [...rollups].slice(0, limit).reverse();
  const activeDays = days.filter((day) => day.activityCount > 0).length;
  const total = days.reduce((sum, day) => sum + day.activityCount, 0);
  const average = activeDays ? total / activeDays : 0;
  return (
    <figure>
      <figcaption className="mb-3 text-sm text-muted-foreground">
        {activeDays} active days, {total} activities, {average.toFixed(1)} per active day in this {period}.
      </figcaption>
      <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label={`${period} wellness activity heatmap`}>
        {days.map((day) => {
          const date = new Date(day.localDate).toISOString().slice(0, 10);
          const intensity = Math.min(4, day.activityCount);
          const label = `${date}: ${day.activityCount} activities, ${day.completedCount} of ${day.scheduledCount} scheduled habits completed, ${Math.round(day.completionPct)} percent`;
          return (
            <div
              key={date}
              role="gridcell"
              tabIndex={0}
              aria-label={label}
              title={label}
              className={cn(
                "aspect-square min-h-7 rounded border border-border focus:outline-none focus:ring-2 focus:ring-primary",
                intensity === 0 && "bg-muted",
                intensity === 1 && "bg-emerald-200 dark:bg-emerald-950",
                intensity === 2 && "bg-emerald-400 dark:bg-emerald-800",
                intensity === 3 && "bg-emerald-600",
                intensity === 4 && "bg-emerald-800 dark:bg-emerald-400",
              )}
            />
          );
        })}
      </div>
      <p className="sr-only">
        Non-visual summary: {activeDays} of {days.length} days had recorded activity. Total recorded activities: {total}.
      </p>
    </figure>
  );
}
