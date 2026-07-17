import type { DomainEvent } from "@/domain/repositories";
import type { DomainEventHandler } from "./dispatcher";
import {
  computeDailyWellnessScore,
  type ComputeDailyWellnessScore,
} from "@/application/use-cases/compute-daily-wellness-score";

const TRACKER_EVENTS = [
  "tracker.sleep.logged",
  "tracker.weight.logged",
  "tracker.mood.logged",
  "tracker.water.logged",
] as const;

function eventInstant(event: DomainEvent) {
  const payload = event.payload as { effectiveAt?: unknown; loggedAt?: unknown };
  const timestamp = payload?.effectiveAt ?? payload?.loggedAt;
  return typeof timestamp === "string" &&
    Number.isFinite(new Date(timestamp).getTime())
    ? new Date(timestamp)
    : event.occurredAt;
}

/** Explicit projection handlers for composition into an outbox worker. */
export function createWellnessScoreProjectionHandlers(
  command: Pick<ComputeDailyWellnessScore, "execute"> = computeDailyWellnessScore,
): Record<(typeof TRACKER_EVENTS)[number], DomainEventHandler> {
  const project: DomainEventHandler = async (event) => {
    await command.execute(event.aggregateId, eventInstant(event));
  };
  return Object.fromEntries(TRACKER_EVENTS.map((type) => [type, project])) as Record<
    (typeof TRACKER_EVENTS)[number],
    DomainEventHandler
  >;
}

export const wellnessScoreProjectionHandlers =
  createWellnessScoreProjectionHandlers();
