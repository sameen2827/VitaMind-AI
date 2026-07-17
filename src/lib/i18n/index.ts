export const SUPPORTED_LOCALES = ["en", "ur"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const catalogs = {
  en: {
    "app.skipToContent": "Skip to main content",
    "settings.language": "Language",
    "safety.emergency":
      "If you may harm yourself or someone else, call your local emergency number now or go to the nearest emergency department.",
    "safety.notMedicalAdvice": "VitaMind provides educational wellness information, not medical advice.",
    "offline.queued": "Saved offline. It will sync when you reconnect.",
  },
  ur: {
    "app.skipToContent": "مرکزی مواد پر جائیں",
    "settings.language": "زبان",
    "safety.emergency":
      "اگر آپ خود کو یا کسی اور کو نقصان پہنچا سکتے ہیں تو ابھی اپنے مقامی ہنگامی نمبر پر کال کریں یا قریبی ایمرجنسی شعبے میں جائیں۔",
    "safety.notMedicalAdvice": "VitaMind تعلیمی فلاحی معلومات فراہم کرتا ہے، طبی مشورہ نہیں۔",
    "offline.queued": "آف لائن محفوظ ہو گیا۔ دوبارہ آن لائن ہونے پر ہم آہنگ ہو جائے گا۔",
  },
} as const;

export type MessageKey = keyof (typeof catalogs)["en"];

export function normalizeLocale(value?: string | null): Locale {
  const language = value?.trim().toLowerCase().split("-")[0];
  return language === "ur" ? "ur" : "en";
}

export function translate(locale: Locale, key: MessageKey): string {
  return catalogs[locale][key] ?? catalogs.en[key];
}

export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return locale === "ur" ? "rtl" : "ltr";
}

export function formatLocalDate(value: Date | string, locale: Locale, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en", {
    dateStyle: "medium",
    timeZone,
  }).format(new Date(value));
}

export function formatWeight(kilograms: number, locale: Locale, unitSystem: "metric" | "imperial"): string {
  const value = unitSystem === "imperial" ? kilograms * 2.2046226218 : kilograms;
  const unit = unitSystem === "imperial" ? "pound" : "kilogram";
  return new Intl.NumberFormat(locale === "ur" ? "ur-PK" : "en", {
    style: "unit",
    unit,
    unitDisplay: "short",
    maximumFractionDigits: 1,
  }).format(value);
}
