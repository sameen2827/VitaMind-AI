"use client";

import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay } from "date-fns";
import { GlassCard } from "@/components/shared/glass-card";
import { cn } from "@/lib/utils";

interface CalendarEvent {
  date: string;
  types: string[];
}

export function ActivityCalendar({ events }: { events: CalendarEvent[] }) {
  const now = new Date();
  const days = eachDayOfInterval({
    start: startOfMonth(now),
    end: endOfMonth(now),
  });

  const eventMap = new Map(
    events.map((e) => [format(new Date(e.date), "yyyy-MM-dd"), e.types]),
  );

  return (
    <GlassCard className="p-6" glow>
      <h3 className="mb-4 font-semibold">{format(now, "MMMM yyyy")}</h3>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-1 font-medium">{d}</div>
        ))}
        {Array.from({ length: days[0].getDay() }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const types = eventMap.get(key) ?? [];
          const active = types.length > 0;
          const isToday = isSameDay(day, now);

          return (
            <div
              key={key}
              className={cn(
                "flex flex-col items-center rounded-lg py-1.5",
                isToday && "ring-1 ring-primary",
                active && "bg-primary/15",
              )}
            >
              <span className={cn("text-xs", isToday && "font-bold text-primary")}>
                {format(day, "d")}
              </span>
              {active && (
                <div className="mt-0.5 flex gap-0.5">
                  {types.slice(0, 3).map((t, i) => (
                    <span
                      key={`${key}-${t}-${i}`}
                      className={cn(
                        "size-1 rounded-full",
                        t === "water" && "bg-cyan-500",
                        t === "sleep" && "bg-violet-500",
                        t === "mood" && "bg-amber-500",
                        t === "weight" && "bg-emerald-500",
                        !["water", "sleep", "mood", "weight"].includes(t) && "bg-primary",
                      )}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
