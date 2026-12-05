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
