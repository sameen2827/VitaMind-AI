import type {
  QueueMessage,
  QueueOptions,
  QueueProvider,
} from "@/server/providers";

interface StoredMessage {
  id: string;
  payload: unknown;
  attempts: number;
  maxAttempts: number;
  visibleAt: number;
  inFlight: boolean;
  idempotencyKey?: string;
}

/**
 * Process-local development adapter. Durable job state remains in Prisma; this
 * adapter only provides delivery semantics and can safely redeliver messages.
 */
export class DevelopmentQueueProvider implements QueueProvider {
  private readonly queues = new Map<string, StoredMessage[]>();
  private readonly idempotencyIds = new Map<string, string>();

  async enqueue<T>(queue: string, payload: T, options: QueueOptions = {}) {
    const dedupeKey = options.idempotencyKey
      ? `${queue}:${options.idempotencyKey}`
      : undefined;
    if (dedupeKey) {
      const existing = this.idempotencyIds.get(dedupeKey);
      if (existing) return existing;
    }

    const message: StoredMessage = {
      id: crypto.randomUUID(),
      payload,
      attempts: 0,
      maxAttempts: options.maxAttempts ?? 3,
      visibleAt: Date.now() + (options.delayMs ?? 0),
      inFlight: false,
      idempotencyKey: dedupeKey,
    };
    const messages = this.queues.get(queue) ?? [];
    messages.push(message);
    this.queues.set(queue, messages);
    if (dedupeKey) this.idempotencyIds.set(dedupeKey, message.id);
    return message.id;
  }

  async receive<T>(queue: string, limit = 1): Promise<Array<QueueMessage<T>>> {
    const now = Date.now();
    const ready = (this.queues.get(queue) ?? [])
      .filter((message) => !message.inFlight && message.visibleAt <= now)
      .slice(0, limit);
    return ready.map((message) => {
      message.inFlight = true;
      message.attempts += 1;
      return {
        id: message.id,
        payload: message.payload as T,
        attempts: message.attempts,
      };
    });
  }

  async acknowledge(queue: string, messageId: string) {
    const messages = this.queues.get(queue) ?? [];
    const message = messages.find((candidate) => candidate.id === messageId);
    this.queues.set(
      queue,
      messages.filter((candidate) => candidate.id !== messageId),
    );
    if (message?.idempotencyKey) this.idempotencyIds.delete(message.idempotencyKey);
  }

  async retry(
    queue: string,
    messageId: string,
    _error: unknown,
    options: { delayMs?: number } = {},
  ) {
    const message = (this.queues.get(queue) ?? []).find(
      (candidate) => candidate.id === messageId,
    );
    if (!message) return;
    if (message.attempts >= message.maxAttempts) {
      await this.acknowledge(queue, messageId);
      return;
    }
    message.inFlight = false;
    message.visibleAt = Date.now() + (options.delayMs ?? 0);
  }

  reset() {
    this.queues.clear();
    this.idempotencyIds.clear();
  }
}

const globalQueue = globalThis as typeof globalThis & {
  __vitaMindDevelopmentQueue?: DevelopmentQueueProvider;
};

export const developmentQueue =
  globalQueue.__vitaMindDevelopmentQueue ?? new DevelopmentQueueProvider();

if (process.env.NODE_ENV !== "production") {
  globalQueue.__vitaMindDevelopmentQueue = developmentQueue;
}
