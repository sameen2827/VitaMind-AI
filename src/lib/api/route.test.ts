import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/config", () => ({
  auth: vi.fn(),
}));

import { ApiRouteError, parseJsonBody } from "./route";

describe("API request parsing", () => {
  it("parses valid JSON", async () => {
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ ok: true }),
    });
    await expect(parseJsonBody(request, 100)).resolves.toEqual({ ok: true });
  });

  it("rejects malformed JSON with a structured route error", async () => {
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      body: "{bad",
    });
    await expect(parseJsonBody(request, 100)).rejects.toMatchObject({
      status: 400,
      code: "BAD_REQUEST",
    } satisfies Partial<ApiRouteError>);
  });

  it("enforces byte limits even without content-length", async () => {
    const request = new Request("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ text: "éééé" }),
    });
    await expect(parseJsonBody(request, 5)).rejects.toMatchObject({
      status: 413,
    });
  });
});
