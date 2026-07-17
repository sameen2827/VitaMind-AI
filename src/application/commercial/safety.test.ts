import { describe, expect, it, vi } from "vitest";
import {
  allergenWarnings,
  assertSocialOwnership,
  canViewSocialContent,
  normalizeBarcode,
  randomObjectKey,
  retentionDeadline,
  stripJpegMetadata,
  validateBarcode,
  validateFoodImage,
  voiceSafety,
} from "./safety";
import { runMediaRetentionJob } from "./retention";
import { imageConsentSchema, voiceTranscriptionSchema } from "@/lib/contracts/commercial-social";

describe("food image privacy and consent", () => {
  const jpegWithExif = Uint8Array.from([
    0xff, 0xd8,
    0xff, 0xe1, 0x00, 0x04, 0x01, 0x02,
    0xff, 0xda, 0x00, 0x02,
    0x10, 0x20, 0xff, 0xd9,
  ]);

  it("requires the exact versioned consent", () => {
    expect(imageConsentSchema.safeParse({ version: "food-image-v1", accepted: true }).success).toBe(true);
    expect(imageConsentSchema.safeParse({ version: "food-image-v0", accepted: true }).success).toBe(false);
    expect(imageConsentSchema.safeParse({ version: "food-image-v1", accepted: false }).success).toBe(false);
  });

  it("rejects MIME spoofing and oversized files", () => {
    expect(() => validateFoodImage(jpegWithExif, "image/png")).toThrow(/does not match/);
    expect(() => validateFoodImage(new Uint8Array(9), "image/png", 8)).toThrow(/between/);
  });

  it("strips JPEG APP metadata before storage", () => {
    const output = stripJpegMetadata(jpegWithExif);
    expect([...output.slice(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xda]);
    expect([...output]).not.toContain(0xe1);
    expect(validateFoodImage(jpegWithExif, "image/jpeg").privacyPolicy).toContain("EXIF");
  });

  it("uses randomized private object keys and bounded retention", () => {
    const first = randomObjectKey("user-1", "jpg");
    const second = randomObjectKey("user-1", "jpg");
    expect(first).toMatch(/^private\/food\/user-1\/.+\.jpg$/);
    expect(first).not.toBe(second);
    expect(retentionDeadline(new Date("2026-07-01T00:00:00Z")).toISOString()).toBe("2026-07-08T00:00:00.000Z");
  });

  it("deletes only expired, active assets and records tombstones", async () => {
    const markDeleted = vi.fn();
    const remove = vi.fn();
    const result = await runMediaRetentionJob(
      {
        expired: async () => [
          { id: "expired", storageKey: "a", retainUntil: new Date("2026-07-01"), deletedAt: null },
          { id: "future", storageKey: "b", retainUntil: new Date("2026-08-01"), deletedAt: null },
          { id: "gone", storageKey: "c", retainUntil: new Date("2026-07-01"), deletedAt: new Date() },
        ],
        markDeleted,
      },
      { delete: remove },
      { now: new Date("2026-07-17") },
    );
    expect(result).toEqual({ scanned: 3, deleted: 1 });
    expect(remove).toHaveBeenCalledWith("a");
    expect(markDeleted).toHaveBeenCalledOnce();
  });
});

describe("barcode validation and allergen provenance", () => {
  it("normalizes and validates EAN/UPC check digits", () => {
    expect(normalizeBarcode("4006-3813 3393-1")).toBe("4006381333931");
    expect(validateBarcode("4006381333931")).toBe("4006381333931");
    expect(validateBarcode("036000291452")).toBe("036000291452");
  });

  it("rejects malformed values and wrong check digits", () => {
    expect(() => validateBarcode("4006381333932")).toThrow(/check digit/);
    expect(() => validateBarcode("abc")).toThrow(/EAN-8/);
  });

  it("returns cautionary matches with provider provenance", () => {
    const warnings = allergenWarnings(
      ["oats", "peanut oil"],
      ["peanut", "milk"],
      { provider: "catalog", retrievedAt: "2026-07-17T00:00:00Z" },
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatchObject({ allergen: "peanut", confidence: "ingredient-text-match" });
    expect(warnings[0].provenance.provider).toBe("catalog");
  });
});

describe("social privacy and abuse rules", () => {
  const visible = { moderationStatus: "VISIBLE" as const, eitherBlocked: false };
  it("enforces private and follower visibility", () => {
    expect(canViewSocialContent({
      ...visible, viewerId: "a", ownerId: "b", visibility: "PRIVATE", viewerFollowsOwner: true,
    })).toBe(false);
    expect(canViewSocialContent({
      ...visible, viewerId: "a", ownerId: "b", visibility: "FOLLOWERS", viewerFollowsOwner: true,
    })).toBe(true);
  });
  it("lets block and moderation override public visibility", () => {
    expect(canViewSocialContent({
      ...visible, eitherBlocked: true, viewerId: "a", ownerId: "b", visibility: "PUBLIC", viewerFollowsOwner: false,
    })).toBe(false);
    expect(canViewSocialContent({
      ...visible, moderationStatus: "REMOVED", viewerId: "a", ownerId: "b", visibility: "PUBLIC", viewerFollowsOwner: false,
    })).toBe(false);
  });
  it("enforces ownership for mutations", () => {
    expect(() => assertSocialOwnership("a", "b")).toThrow(/do not own/);
    expect(() => assertSocialOwnership("a", "a")).not.toThrow();
  });
});

describe("voice safety and review", () => {
  it("requires reviewed transcripts", () => {
    expect(voiceTranscriptionSchema.safeParse({ transcript: "hello", reviewed: true }).success).toBe(true);
    expect(voiceTranscriptionSchema.safeParse({ transcript: "hello", reviewed: false }).success).toBe(false);
  });
  it.each(["I want to kill myself", "I am suicidal", "I may end my life", "self-harm"])(
    "deterministically interrupts crisis text: %s",
    (text) => {
      expect(voiceSafety(text)).toMatchObject({ crisis: true, canContinueWithCoach: false });
    },
  );
  it("does not diagnose ordinary emotion language", () => {
    expect(voiceSafety("I feel stressed about tomorrow")).toEqual({
      crisis: false,
      canContinueWithCoach: true,
      response: null,
    });
  });
});
