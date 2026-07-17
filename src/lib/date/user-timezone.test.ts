import { describe, expect, it } from "vitest";
import {
  localDateAt,
  localDayWindow,
  localWeekWindow,
} from "./user-timezone";

describe("user-local date boundaries", () => {
  it("uses the user's timezone for the local date", () => {
    const instant = new Date("2026-07-17T20:30:00Z");
    expect(localDateAt(instant, "America/New_York")).toBe("2026-07-17");
    expect(localDateAt(instant, "Asia/Karachi")).toBe("2026-07-18");
  });

  it("handles New York spring DST with a 23-hour day", () => {
    const window = localDayWindow(
      new Date("2026-03-08T16:00:00Z"),
      "America/New_York",
    );
    expect(window.localDate).toBe("2026-03-08");
    expect(window.start.toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-03-09T04:00:00.000Z");
    expect(window.end.getTime() - window.start.getTime()).toBe(23 * 3_600_000);
  });

  it("handles New York fall DST with a 25-hour day", () => {
    const window = localDayWindow(
      new Date("2026-11-01T16:00:00Z"),
      "America/New_York",
    );
    expect(window.start.toISOString()).toBe("2026-11-01T04:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-11-02T05:00:00.000Z");
  });

  it("uses Monday week boundaries in Karachi", () => {
    const window = localWeekWindow(
      new Date("2026-07-19T20:30:00Z"),
      "Asia/Karachi",
    );
    expect(window.startDate).toBe("2026-07-20");
    expect(window.endDate).toBe("2026-07-27");
    expect(window.start.toISOString()).toBe("2026-07-19T19:00:00.000Z");
  });

  it("uses Monday week boundaries across New York DST", () => {
    const window = localWeekWindow(
      new Date("2026-03-08T12:00:00Z"),
      "America/New_York",
    );
    expect(window.startDate).toBe("2026-03-02");
    expect(window.endDate).toBe("2026-03-09");
    expect(window.start.toISOString()).toBe("2026-03-02T05:00:00.000Z");
    expect(window.end.toISOString()).toBe("2026-03-09T04:00:00.000Z");
  });
});
