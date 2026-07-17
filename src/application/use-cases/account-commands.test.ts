import { describe, expect, it, vi } from "vitest";
import type { AiConversationRepository } from "@/domain/repositories";
import { SymptomSessionOwnership } from "./account-commands";

describe("owned symptom sessions", () => {
  it("always scopes ownership checks by both user and resource id", async () => {
    const assertSymptomSessionOwner = vi.fn().mockResolvedValue(false);
    const repository = {
      assertSymptomSessionOwner,
    } as unknown as AiConversationRepository;
    const ownership = new SymptomSessionOwnership(repository);

    await expect(ownership.assert("user-a", "session-b")).resolves.toBe(false);
    expect(assertSymptomSessionOwner).toHaveBeenCalledWith("user-a", "session-b");
  });
});
