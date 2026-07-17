import { describe, expect, it, vi } from "vitest";
import type { OutboxRepository } from "@/domain/repositories";
import { OutboxDispatcher } from "./dispatcher";

describe("outbox dispatcher", () => {
  it("marks successful events processed", async () => {
    const repository = {
      claim: vi.fn().mockResolvedValue([
        {
          id: "event-1",
          type: "tracker.logged",
          aggregateType: "User",
          aggregateId: "user-1",
          payload: {},
          attempts: 1,
          occurredAt: new Date(),
        },
      ]),
      markProcessed: vi.fn(),
      markFailed: vi.fn(),
    } as unknown as OutboxRepository;
    const handler = vi.fn();
    const dispatcher = new OutboxDispatcher(
      repository,
      { "tracker.logged": handler },
      "worker-1",
    );

    await dispatcher.dispatchBatch();

    expect(handler).toHaveBeenCalledOnce();
    expect(repository.markProcessed).toHaveBeenCalledWith("event-1");
    expect(repository.markFailed).not.toHaveBeenCalled();
  });

  it("records retry metadata when a handler fails", async () => {
    const repository = {
      claim: vi.fn().mockResolvedValue([
        {
          id: "event-2",
          type: "tracker.logged",
          aggregateType: "User",
          aggregateId: "user-1",
          payload: {},
          attempts: 2,
          occurredAt: new Date(),
        },
      ]),
      markProcessed: vi.fn(),
      markFailed: vi.fn(),
    } as unknown as OutboxRepository;
    const dispatcher = new OutboxDispatcher(
      repository,
      { "tracker.logged": vi.fn().mockRejectedValue(new Error("temporary")) },
      "worker-1",
    );

    await dispatcher.dispatchBatch();

    expect(repository.markFailed).toHaveBeenCalledWith(
      "event-2",
      "temporary",
      expect.any(Date),
    );
  });
});
