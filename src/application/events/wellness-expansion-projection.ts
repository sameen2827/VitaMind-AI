import { Prisma } from "@prisma/client";
import type { DomainEvent } from "@/domain/repositories";
import type { DomainEventHandler } from "./dispatcher";
import { prisma } from "@/lib/db/prisma";
import { localDateAt, localDateDatabaseValue } from "@/lib/date/user-timezone";

const TRACKER_KIND: Record<string, string> = {
  "tracker.sleep.logged": "sleep",
  "tracker.weight.logged": "body",
  "tracker.mood.logged": "mood",
  "tracker.water.logged": "hydration",
};

function eventInstant(event: DomainEvent) {
  const payload = event.payload as { effectiveAt?: unknown; loggedAt?: unknown };
  const value = payload.effectiveAt ?? payload.loggedAt;
  return typeof value === "string" && Number.isFinite(new Date(value).getTime())
    ? new Date(value)
    : event.occurredAt;
}

export function createWellnessExpansionProjectionHandler(): DomainEventHandler {
  return async (event) => {
    const kind = TRACKER_KIND[event.type] ?? "wellness";
    const occurredAt = eventInstant(event);
    const preferences = await prisma.userPreferences.findUnique({
      where: { userId: event.aggregateId },
      select: { timezone: true },
    });
    const timezone = preferences?.timezone ?? "UTC";
    const localDate = localDateAt(occurredAt, timezone);
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.wellnessTimelineEvent.createMany({
        data: [{
          userId: event.aggregateId,
          domainEventKey: `domain-event:${event.id}`,
          type: event.type,
          title: `${kind[0].toUpperCase()}${kind.slice(1)} recorded`,
          occurredAt,
          metadata: event.payload as Prisma.InputJsonValue,
        }],
        skipDuplicates: true,
      });
      if (!claimed.count) return;
      const existing = await tx.wellnessActivityRollup.findUnique({
        where: { userId_localDate: { userId: event.aggregateId, localDate: localDateDatabaseValue(localDate) } },
      });
      const breakdown = (existing?.breakdown as Record<string, number> | null) ?? {};
      breakdown[kind] = (breakdown[kind] ?? 0) + 1;
      await tx.wellnessActivityRollup.upsert({
        where: { userId_localDate: { userId: event.aggregateId, localDate: localDateDatabaseValue(localDate) } },
        create: {
          userId: event.aggregateId,
          localDate: localDateDatabaseValue(localDate),
          timezone,
          activityCount: 1,
          breakdown,
        },
        update: {
          activityCount: { increment: 1 },
          breakdown,
        },
      });
    });
  };
}

export const wellnessExpansionProjectionHandlers = Object.fromEntries(
  Object.keys(TRACKER_KIND).map((type) => [type, createWellnessExpansionProjectionHandler()]),
) as Record<string, DomainEventHandler>;
