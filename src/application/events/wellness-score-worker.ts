import { DefaultOutboxWorker, OutboxDispatcher } from "./dispatcher";
import { wellnessScoreProjectionHandlers } from "./wellness-score-projection";
import { wellnessExpansionProjectionHandlers } from "./wellness-expansion-projection";
import { outboxRepository } from "@/infrastructure/events/prisma-outbox";

/**
 * Explicit worker entry point for a scheduler/queue runner.
 * Dashboard and analytics GET rendering never invoke this projection.
 */
export const wellnessScoreOutboxWorker = new DefaultOutboxWorker(
  new OutboxDispatcher(
    outboxRepository,
    Object.fromEntries(
      Object.keys(wellnessScoreProjectionHandlers).map((type) => [
        type,
        async (event: Parameters<(typeof wellnessScoreProjectionHandlers)[keyof typeof wellnessScoreProjectionHandlers]>[0]) => {
          await wellnessScoreProjectionHandlers[type as keyof typeof wellnessScoreProjectionHandlers](event);
          await wellnessExpansionProjectionHandlers[type](event);
        },
      ]),
    ),
    `wellness-score-${process.pid}`,
  ),
);
