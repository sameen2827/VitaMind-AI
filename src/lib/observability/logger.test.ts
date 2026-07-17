import { describe, expect, it } from "vitest";
import { redact } from "./logger";

describe("structured log redaction", () => {
  it("redacts nested credentials, wellness text, and bearer tokens", () => {
    expect(redact({
      authorization: "Bearer abc",
      nested: { refreshToken: "secret", journal: "private", safe: "Bearer xyz" },
    })).toEqual({
      authorization: "[REDACTED]",
      nested: { refreshToken: "[REDACTED]", journal: "[REDACTED]", safe: "Bearer [REDACTED]" },
    });
  });

  it("handles cycles without leaking or throwing", () => {
    const value: Record<string, unknown> = { safe: true };
    value.self = value;
    expect(redact(value)).toEqual({ safe: true, self: "[CIRCULAR]" });
  });
});
