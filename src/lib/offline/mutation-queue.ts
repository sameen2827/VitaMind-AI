export const OFFLINE_QUEUE_LIMIT = 100;
export const OFFLINE_MAX_ATTEMPTS = 5;

export type OfflineTrackerMutation = {
  idempotencyKey: string;
  endpoint: "/api/v1/trackers/offline";
  method: "POST";
  body: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  nextAttemptAt: string;
};

export type QueueConflictPolicy = "server-wins";
export type FlushResult = "applied" | "duplicate" | "conflict" | "retry";

export function enqueueMutation(
  queue: readonly OfflineTrackerMutation[],
  mutation: Omit<OfflineTrackerMutation, "attempts" | "nextAttemptAt">,
  limit = OFFLINE_QUEUE_LIMIT,
): OfflineTrackerMutation[] {
  if (queue.some((entry) => entry.idempotencyKey === mutation.idempotencyKey)) return [...queue];
  if (queue.length >= limit) throw new Error("Offline queue is full. Reconnect before adding more entries.");
  return [...queue, { ...mutation, attempts: 0, nextAttemptAt: mutation.createdAt }];
}

export function applyFlushResult(
  queue: readonly OfflineTrackerMutation[],
  idempotencyKey: string,
  result: FlushResult,
  now = new Date(),
): OfflineTrackerMutation[] {
  if (result === "applied" || result === "duplicate" || result === "conflict") {
    // Explicit server-wins policy: conflicts are acknowledged and removed, never overwritten.
    return queue.filter((entry) => entry.idempotencyKey !== idempotencyKey);
  }
  return queue.flatMap((entry) => {
    if (entry.idempotencyKey !== idempotencyKey) return [entry];
    const attempts = entry.attempts + 1;
    if (attempts >= OFFLINE_MAX_ATTEMPTS) return [];
    const delayMs = Math.min(60_000, 1_000 * 2 ** attempts);
    return [{ ...entry, attempts, nextAttemptAt: new Date(now.getTime() + delayMs).toISOString() }];
  });
}
