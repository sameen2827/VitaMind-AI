import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  storageGet: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    weeklyReflection: { findFirst: mocks.findFirst },
  },
}));

vi.mock("@/infrastructure/providers/artifact-storage", () => ({
  artifactStorage: { get: mocks.storageGet },
}));

import { getReflectionArtifact } from "./coach-generation.service";

describe("weekly reflection artifact ownership", () => {
  beforeEach(() => vi.clearAllMocks());

  it("scopes lookup to the authenticated owner and returns metadata", async () => {
    mocks.findFirst.mockResolvedValue({
      artifact: {
        storageKey: "weekly/owner/week/v1/file.pdf",
        contentType: "application/pdf",
        sizeBytes: 4,
        fileName: "weekly.pdf",
      },
    });
    mocks.storageGet.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));

    const result = await getReflectionArtifact("owner", "reflection-1");

    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { id: "reflection-1", userId: "owner", status: "READY" },
      include: { artifact: true },
    });
    expect(result?.metadata.storageKey).toBe("weekly/owner/week/v1/file.pdf");
    expect(result?.metadata.storageKey).not.toContain("base64");
  });

  it("does not read storage when ownership lookup fails", async () => {
    mocks.findFirst.mockResolvedValue(null);
    expect(await getReflectionArtifact("other-user", "reflection-1")).toBeNull();
    expect(mocks.storageGet).not.toHaveBeenCalled();
  });
});
