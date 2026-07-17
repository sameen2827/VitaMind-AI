import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  NON_DIAGNOSTIC_DISCLAIMER,
  generateDailyBriefContent,
  generateWeeklyReflectionContent,
} from "./coach-generation";
import { localWeekWindow } from "@/lib/date/user-timezone";
import { DevelopmentQueueProvider } from "@/infrastructure/providers/development-queue";
import { MemoryArtifactStorageProvider } from "@/infrastructure/providers/artifact-storage";
import { buildWeeklyReflectionPdf } from "@/server/services/coach-pdf";

describe("daily coach generation", () => {
  it("uses complete fallback content when a validated snapshot is unavailable", () => {
    const result = generateDailyBriefContent({
      firstName: "Ari",
      healthGoals: ["improve sleep"],
    });

    expect(result.fallbackUsed).toBe(true);
    expect(Object.values(result.content).every((value) => value.length > 0)).toBe(true);
    expect(result.content.challenge).toContain("improve sleep");
    expect(result.content.disclaimer).toBe(NON_DIAGNOSTIC_DISCLAIMER);
  });

  it("rejects an invalid score snapshot and falls back safely", () => {
    const result = generateDailyBriefContent({
      score: {
        score: 140,
        confidence: 2,
        hydration: -1,
        sleep: null,
        activity: null,
        mental: null,
      },
    });
    expect(result.fallbackUsed).toBe(true);
    expect(result.content.summary).toContain("not enough validated");
  });
});

describe("weekly reflection", () => {
  it("uses canonical Monday boundaries across a timezone transition", () => {
    const window = localWeekWindow(
      new Date("2026-03-08T07:30:00.000Z"),
      "America/New_York",
    );
    expect(window.startDate).toBe("2026-03-02");
    expect(window.endDate).toBe("2026-03-09");
    expect(window.start.toISOString()).toBe("2026-03-02T05:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-03-09T04:00:00.000Z");
  });

  it("labels projections as non-diagnostic with bounded confidence", () => {
    const reflection = generateWeeklyReflectionContent({
      scoreValues: [60, 62, 64, 68, 70],
      hydrationValues: [1500, 1700, 1800],
      sleepMinutes: [420, 440, 430],
      moods: [3, 4, 4],
      weightsKg: [75, 74.8],
      completedGoals: 5,
      totalGoals: 7,
    });
    expect(reflection.predictions.nonDiagnostic).toBe(true);
    expect(reflection.predictions.confidence).toBeGreaterThan(0);
    expect(reflection.predictions.confidence).toBeLessThanOrEqual(0.95);
    expect(reflection.disclaimer).toBe(NON_DIAGNOSTIC_DISCLAIMER);
  });
});

describe("development providers", () => {
  it("deduplicates concurrent queue submissions", async () => {
    const queue = new DevelopmentQueueProvider();
    const ids = await Promise.all(
      Array.from({ length: 10 }, () =>
        queue.enqueue("coach", { targetId: "brief-1" }, { idempotencyKey: "same" }),
      ),
    );
    expect(new Set(ids).size).toBe(1);
    expect(await queue.receive("coach", 10)).toHaveLength(1);
  });

  it("redelivers retries and stops at max attempts", async () => {
    const queue = new DevelopmentQueueProvider();
    const id = await queue.enqueue("coach", {}, { maxAttempts: 2 });
    expect((await queue.receive("coach"))[0]?.attempts).toBe(1);
    await queue.retry?.("coach", id, new Error("temporary"));
    expect((await queue.receive("coach"))[0]?.attempts).toBe(2);
    await queue.retry?.("coach", id, new Error("final"));
    expect(await queue.receive("coach")).toEqual([]);
  });

  it("stores multi-page artifacts as bytes, never base64 data URLs", async () => {
    const storage = new MemoryArtifactStorageProvider();
    const pdf = await buildWeeklyReflectionPdf({
      userName: "Test User",
      weekLabel: "2026-07-13 to 2026-07-19",
      content: generateWeeklyReflectionContent({
        scoreValues: [],
        hydrationValues: [],
        sleepMinutes: [],
        moods: [],
        weightsKg: [],
        completedGoals: 0,
        totalGoals: 0,
      }),
    });
    const object = await storage.put(
      "weekly/user/2026-07-13/v1/artifact.pdf",
      pdf,
      "application/pdf",
    );
    const reference = await storage.getDownloadReference?.(object.key);
    const loaded = await PDFDocument.load((await storage.get(object.key))!);

    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(2);
    expect(reference).not.toContain("base64");
    expect(reference).not.toContain("data:");
    expect(object.size).toBe(pdf.byteLength);
  });

  it("rejects artifact path traversal", async () => {
    const storage = new MemoryArtifactStorageProvider();
    await expect(storage.put("../secret.pdf", new Uint8Array([1]))).rejects.toThrow(
      "Invalid artifact storage key",
    );
  });
});
