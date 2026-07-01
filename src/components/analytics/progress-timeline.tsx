import { format } from "date-fns";
import { GlassCard } from "@/components/shared/glass-card";

interface TimelineEvent {
  date: Date;
  type: string;
  title: string;
  icon: string;
}

export function ProgressTimeline({ events }: { events: TimelineEvent[] }) {
  return (
    <GlassCard className="p-6" glow>
      <h3 className="mb-4 font-semibold">Progress Timeline</h3>
      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">Start logging to see your timeline</p>
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:left-[7px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-border">
          {events.slice(0, 10).map((event, i) => (
            <div key={i} className="relative">
              <span className="absolute -left-6 top-0.5 flex size-4 items-center justify-center rounded-full bg-background text-[10px] ring-2 ring-primary">
                {event.icon}
              </span>
              <p className="text-sm font-medium">{event.title}</p>
              <p className="text-xs text-muted-foreground">
                {format(event.date, "MMM d, h:mm a")}
              </p>
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
