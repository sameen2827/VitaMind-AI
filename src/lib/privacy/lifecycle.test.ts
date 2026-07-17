import { describe, expect, it } from "vitest";
import {
  assertPrivacyOwner,
  buildStructuredExport,
  issueDeletionConfirmation,
  verifyDeletionConfirmation,
} from "./lifecycle";

describe("privacy lifecycle", () => {
  it("requires ownership for export and deletion operations", () => {
    expect(() => assertPrivacyOwner("user-a", "user-b")).toThrow("FORBIDDEN");
    expect(() => assertPrivacyOwner("user-a", "user-a")).not.toThrow();
  });

  it("uses expiring one-time deletion confirmation material", () => {
    const now = new Date("2026-07-17T00:00:00Z");
    const confirmation = issueDeletionConfirmation(now);
    expect(verifyDeletionConfirmation(confirmation.token, confirmation.tokenHash, confirmation.expiresAt, now)).toBe(true);
    expect(verifyDeletionConfirmation("wrong", confirmation.tokenHash, confirmation.expiresAt, now)).toBe(false);
    expect(verifyDeletionConfirmation(confirmation.token, confirmation.tokenHash, confirmation.expiresAt, new Date("2026-07-18"))).toBe(false);
  });

  it("exports a versioned complete top-level structure", () => {
    const output = buildStructuredExport({
      user: {}, preferences: {}, health: {}, ai: {}, connectors: [], consents: [], audit: [],
    }, new Date("2026-07-17T00:00:00Z"));
    expect(Object.keys(output).sort()).toEqual([
      "ai", "audit", "connectors", "consents", "exportedAt", "health", "preferences", "schemaVersion", "user",
    ]);
  });
});
