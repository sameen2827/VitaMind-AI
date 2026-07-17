import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  CONNECTOR_PROVIDERS,
  LocalAesGcmCredentialCipher,
  defaultConnectorRegistry,
  revokeConnection,
  webhookDedupeKey,
  type HealthConnectorAdapter,
} from "./framework";

describe("connector framework", () => {
  it("encrypts credentials with authenticated random envelopes", () => {
    const key = randomBytes(32).toString("base64");
    const cipher = new LocalAesGcmCredentialCipher(key);
    const first = cipher.encrypt({ accessToken: "secret", refreshToken: "more-secret" });
    const second = cipher.encrypt({ accessToken: "secret", refreshToken: "more-secret" });

    expect(first.ciphertext).not.toContain("secret");
    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(cipher.decrypt(first)).toEqual({ accessToken: "secret", refreshToken: "more-secret" });
    expect(() => cipher.decrypt({ ...first, tag: randomBytes(16).toString("base64") })).toThrow();
  });

  it("defaults every provider to disabled", () => {
    const registry = defaultConnectorRegistry();
    expect([...registry.keys()]).toEqual(CONNECTOR_PROVIDERS);
    expect([...registry.values()].every((adapter) => !adapter.enabled)).toBe(true);
  });

  it("deduplicates provider events deterministically and separately", () => {
    expect(webhookDedupeKey("fitbit", "event-1")).toBe(webhookDedupeKey("fitbit", "event-1"));
    expect(webhookDedupeKey("fitbit", "event-1")).not.toBe(webhookDedupeKey("garmin", "event-1"));
  });

  it("revokes remotely before marking a connection revoked", async () => {
    const order: string[] = [];
    const adapter = {
      revoke: vi.fn(async () => { order.push("provider"); }),
    } as unknown as HealthConnectorAdapter;
    await revokeConnection(adapter, {}, async () => { order.push("local"); });
    expect(order).toEqual(["provider", "local"]);
  });
});
