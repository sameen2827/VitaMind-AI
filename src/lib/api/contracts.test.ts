import { describe, expect, it } from "vitest";
import { apiFailure, apiSuccess } from "./contracts";

describe("API result factories", () => {
  it("creates a typed success result", () => {
    expect(apiSuccess({ id: "entry-1" })).toEqual({
      ok: true,
      data: { id: "entry-1" },
    });
  });

  it("preserves structured error details", () => {
    expect(
      apiFailure("VALIDATION_ERROR", "Invalid input", { field: "weightKg" }),
    ).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid input",
        details: { field: "weightKg" },
      },
    });
  });
});
