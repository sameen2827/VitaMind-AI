import { describe, expect, it } from "vitest";
import { catalogs, formatWeight, localeDirection, normalizeLocale, translate } from "./index";

describe("localization", () => {
  it("keeps complete English and Urdu safety catalogs", () => {
    expect(Object.keys(catalogs.ur)).toEqual(Object.keys(catalogs.en));
    expect(translate("ur", "safety.emergency")).toContain("ہنگامی");
    expect(translate("en", "safety.emergency")).toContain("emergency");
  });

  it("keeps default URLs compatible by normalizing missing locale to English", () => {
    expect(normalizeLocale(undefined)).toBe("en");
    expect(normalizeLocale("ur-PK")).toBe("ur");
    expect(localeDirection("ur")).toBe("rtl");
  });

  it("formats locale-aware units", () => {
    expect(formatWeight(10, "en", "metric")).toMatch(/10.*kg/);
    expect(formatWeight(10, "en", "imperial")).toMatch(/22/);
  });
});
