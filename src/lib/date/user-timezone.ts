export type LocalDate = `${number}-${number}-${number}`;

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timezone: string) {
  let value = dateFormatterCache.get(timezone);
  if (!value) {
    value = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dateFormatterCache.set(timezone, value);
  }
  return value;
}

export function assertTimeZone(timezone: string) {
  try {
    formatter(timezone).format(new Date(0));
    return timezone;
  } catch {
    throw new RangeError(`Invalid IANA timezone: ${timezone}`);
  }
}

export function localDateAt(instant: Date, timezone: string): LocalDate {
  const parts = Object.fromEntries(
    formatter(assertTimeZone(timezone))
      .formatToParts(instant)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}` as LocalDate;
}

function parseLocalDate(localDate: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate);
  if (!match) throw new RangeError(`Invalid local date: ${localDate}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid local date: ${localDate}`);
  }
  return { year, month, day };
}

function zonedParts(instant: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  return Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  ) as Record<"year" | "month" | "day" | "hour" | "minute" | "second", number>;
}

function offsetAt(instant: Date, timezone: string) {
  const parts = zonedParts(instant, timezone);
  const representedAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return representedAsUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Converts user-local midnight to an instant without assuming a fixed UTC offset. */
export function localDateStart(localDate: LocalDate | string, timezone: string) {
  assertTimeZone(timezone);
  const { year, month, day } = parseLocalDate(localDate);
  const wallClockUtc = Date.UTC(year, month - 1, day);
  let candidate = wallClockUtc;
  for (let index = 0; index < 4; index += 1) {
    candidate = wallClockUtc - offsetAt(new Date(candidate), timezone);
  }
  return new Date(candidate);
}

export function addLocalDays(localDate: LocalDate | string, days: number): LocalDate {
  const { year, month, day } = parseLocalDate(localDate);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return [
    result.getUTCFullYear().toString().padStart(4, "0"),
    (result.getUTCMonth() + 1).toString().padStart(2, "0"),
    result.getUTCDate().toString().padStart(2, "0"),
  ].join("-") as LocalDate;
}

export function localDayWindow(instant: Date, timezone: string) {
  const localDate = localDateAt(instant, timezone);
  return {
    localDate,
    start: localDateStart(localDate, timezone),
    end: localDateStart(addLocalDays(localDate, 1), timezone),
  };
}

export function localWeekWindow(instant: Date, timezone: string) {
  const localDate = localDateAt(instant, timezone);
  const { year, month, day } = parseLocalDate(localDate);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const startDate = addLocalDays(localDate, -(weekday === 0 ? 6 : weekday - 1));
  const endDate = addLocalDays(startDate, 7);
  return {
    startDate,
    endDate,
    start: localDateStart(startDate, timezone),
    end: localDateStart(endDate, timezone),
  };
}

/** Prisma @db.Date values are represented as UTC-midnight Date objects. */
export function localDateDatabaseValue(localDate: LocalDate | string) {
  const { year, month, day } = parseLocalDate(localDate);
  return new Date(Date.UTC(year, month - 1, day));
}
