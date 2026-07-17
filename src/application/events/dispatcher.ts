import type { DomainEvent, OutboxRepository } from "@/domain/repositories";

export type DomainEventHandler = (event: DomainEvent) => Promise<void>;

export class OutboxDispatcher {
  constructor(
    private readonly outbox: OutboxRepository,
    private readonly handlers: Readonly<Record<string, DomainEventHandler>>,
    private readonly workerId: string,
  ) {}

  async dispatchBatch(limit = 25) {
    const events = await this.outbox.claim(limit, this.workerId);
    for (const event of events) {
      try {
        const handler = this.handlers[event.type];
        if (!handler) throw new Error(`No handler registered for ${event.type}`);
        await handler(event);
        await this.outbox.markProcessed(event.id);
      } catch (error) {
        const retryDelayMs = Math.min(60_000, 1000 * 2 ** Math.min(event.attempts, 6));
        await this.outbox.markFailed(
          event.id,
          error instanceof Error ? error.message : String(error),
          new Date(Date.now() + retryDelayMs),
        );
      }
    }
    return events.length;
  }
}

export interface OutboxWorker {
  runOnce(limit?: number): Promise<number>;
}

export class DefaultOutboxWorker implements OutboxWorker {
  constructor(private readonly dispatcher: OutboxDispatcher) {}
  runOnce(limit?: number) {
    return this.dispatcher.dispatchBatch(limit);
  }
}
