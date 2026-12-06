import type { Cents } from "./types";

/** Rounds half away from zero, so positive and negative amounts behave symmetrically. */
export function roundCents(value: number): Cents {
  const rounded = Math.sign(value) * Math.round(Math.abs(value));
  // Avoid returning -0.
  return rounded === 0 ? 0 : rounded;
}

/** Sums a list of cent values. */
export function sumCents(values: readonly Cents[]): Cents {
  return values.reduce((acc, v) => acc + v, 0);
}

/**
 * Parses user input like "1.234,56", "1,234.56", "2'500", "1 200 €" or "85" into cents.
 * Returns null if invalid.
 */
export function parseMoney(input: string): Cents | null {
  const trimmed = input.trim().replace(/[\s\u00A0\u202F'’€]/g, "");
  if (trimmed === "") return null;
  let normalized = trimmed;
  const lastComma = normalized.lastIndexOf(",");
  const lastDot = normalized.lastIndexOf(".");
  if (lastComma > lastDot) {
    if (lastDot === -1 && /^-?\d{1,3}(,\d{3}){2,}$/.test(normalized)) {
      // Multi-group English thousands separators without decimals, e.g. "1,000,000".
      normalized = normalized.replace(/,/g, "");
    } else {
      // German format: dots are thousands separators, comma is the decimal separator.
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    }
  } else if (lastDot > lastComma && lastComma !== -1) {
    // English format with thousands commas.
    normalized = normalized.replace(/,/g, "");
  } else if (lastDot !== -1 && /^-?\d{1,3}(\.\d{3})+$/.test(normalized)) {
    // "1.234" without decimals is a German thousands separator.
    normalized = normalized.replace(/\./g, "");
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  return roundCents(Number(normalized) * 100);
}

/** Formats cents as a localized currency string. */
export function formatMoney(cents: Cents, locale: string, withDecimals = true): string {
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-IE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  }).format(cents / 100);
}
