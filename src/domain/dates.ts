import type { IsoDate } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtc(date: IsoDate): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Returns true for a valid "YYYY-MM-DD" string. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = toUtc(value);
  return new Date(t).toISOString().slice(0, 10) === value;
}

/** Adds days to an ISO date. */
export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative if `to` is in the past). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Today's date in the given time zone as ISO date. */
export function todayIso(timeZone = "Europe/Berlin", now = new Date()): IsoDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
}

/** Converts months before the wedding into a (negative) day offset. */
export function monthsBefore(months: number): number {
  return months === 0 ? 0 : -Math.round(months * 30.44);
}

/** Formats an ISO date ("2027-07-17") cleanly for UI display ("17. Jul" / "17. Jul 2027" in DE, "Jul 17" in EN). */
export function formatShortDate(
  iso: string | null | undefined,
  locale: "de" | "en" = "de",
  includeYear = false,
): string {
  if (!iso || !isIsoDate(iso)) return iso ?? "";
  const date = new Date(toUtc(iso));
  const formatted = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-US", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(date);
  return formatted;
}

/** Pluralizes German/English age-group names cleanly for UI summaries (e.g. "2 Erwachsene", "1 Kind"). */
export function pluralizeAgeGroup(
  name: string,
  count: number,
  locale: "de" | "en" = "de",
): string {
  if (count === 1) return name;
  const lower = name.trim().toLowerCase();
  if (locale === "de") {
    if (lower === "erwachsener") return "Erwachsene";
    if (lower === "kind") return "Kinder";
    if (lower === "baby") return "Babys";
  } else {
    if (lower === "adult") return "Adults";
    if (lower === "child") return "Children";
    if (lower === "baby") return "Babies";
  }
  return name;
}
