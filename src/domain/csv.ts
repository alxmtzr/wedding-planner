import type { AgeGroup, Circle, Meal, Rsvp, Side } from "./types";

/** A guest as represented in CSV import/export. */
export interface CsvGuest {
  firstName: string;
  lastName: string;
  groupName?: string;
  household: string;
  ageGroupId: string;
  rsvp: Rsvp;
  meal: Meal;
  glutenFree: boolean;
  allergies: string;
  side: Side;
  circle: Circle;
  phone: string;
  email: string;
  invitationSent: boolean;
  notes: string;
}

export const CSV_COLUMNS = [
  "first_name",
  "last_name",
  "household",
  "age_group",
  "rsvp",
  "meal",
  "gluten_free",
  "allergies",
  "side",
  "circle",
  "phone",
  "email",
  "invitation_sent",
  "notes",
  "group",
] as const;

// Accepted spellings (codes plus German/English labels) for enum columns.
const RSVP_ALIASES: Record<string, Rsvp> = {
  yes: "yes", ja: "yes", zugesagt: "yes", confirmed: "yes",
  no: "no", nein: "no", abgesagt: "no", declined: "no",
  pending: "pending", offen: "pending", unsicher: "pending", "": "pending",
};
const MEAL_ALIASES: Record<string, Meal> = {
  unknown: "unknown", unbekannt: "unknown", "": "unknown",
  regular: "regular", normal: "regular",
  vegetarian: "vegetarian", vegetarisch: "vegetarian",
  vegan: "vegan",
};
const SIDE_ALIASES: Record<string, Side> = {
  bride: "bride", braut: "bride",
  groom: "groom", "bräutigam": "groom", brautigam: "groom",
  both: "both", beide: "both", "": "both",
};
const CIRCLE_ALIASES: Record<string, Circle> = {
  family: "family", familie: "family",
  friends: "friends", freunde: "friends",
  colleagues: "colleagues", kollegen: "colleagues",
  other: "other", sonstige: "other", "": "other",
};
const TRUE_VALUES = new Set(["1", "true", "yes", "ja", "x"]);

function escapeCell(value: string, delimiter: string): string {
  if (/["\r\n]/.test(value) || value.includes(delimiter)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Serializes guests to CSV (semicolon-separated with BOM, so Excel opens it correctly). */
export function guestsToCsv(guests: readonly CsvGuest[], ageGroups: readonly AgeGroup[]): string {
  const names = new Map(ageGroups.map((g) => [g.id, g.name]));
  const d = ";";
  const lines = [CSV_COLUMNS.join(d)];
  for (const g of guests) {
    const cells = [
      g.firstName, g.lastName, g.household, names.get(g.ageGroupId) ?? "", g.rsvp, g.meal,
      g.glutenFree ? "yes" : "no", g.allergies, g.side, g.circle, g.phone, g.email,
      g.invitationSent ? "yes" : "no", g.notes, g.groupName ?? "",
    ];
    lines.push(cells.map((c) => escapeCell(c, d)).join(d));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

/** Parses CSV text (RFC 4180 quoting) into rows of cells. */
export function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** Detects the delimiter from the header line. */
export function detectDelimiter(text: string): string {
  const header = text.replace(/^\uFEFF/, "").split(/\r?\n/)[0] ?? "";
  const counts = [";", ",", "\t"].map((d) => [d, header.split(d).length - 1] as const);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ";";
}

export interface CsvParseResult {
  guests: CsvGuest[];
  /** Line number (1-based, including header) and error code. */
  errors: { line: number; error: string }[];
}

/**
 * Parses an imported guest CSV. Age groups are matched by name (case-insensitive);
 * unknown names fall back to the last age group (usually adults).
 */
export function parseGuestCsv(text: string, ageGroups: readonly AgeGroup[]): CsvParseResult {
  const rows = parseCsvRows(text, detectDelimiter(text));
  const result: CsvParseResult = { guests: [], errors: [] };
  if (rows.length === 0) return result;
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (col: string) => header.indexOf(col);
  if (idx("first_name") === -1) {
    result.errors.push({ line: 1, error: "missing_first_name_column" });
    return result;
  }
  const sorted = [...ageGroups].sort((a, b) => a.sortOrder - b.sortOrder);
  const byName = new Map(sorted.map((g) => [g.name.trim().toLowerCase(), g.id]));
  const fallbackGroup = sorted[sorted.length - 1]?.id ?? "";

  rows.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (col: string) => (idx(col) === -1 ? "" : (cells[idx(col)] ?? "").trim());
    const firstName = get("first_name");
    if (!firstName) {
      result.errors.push({ line, error: "missing_first_name" });
      return;
    }
    const pick = <T>(aliases: Record<string, T>, col: string): T | undefined =>
      aliases[get(col).toLowerCase()];
    const rsvp = pick(RSVP_ALIASES, "rsvp");
    const meal = pick(MEAL_ALIASES, "meal");
    const side = pick(SIDE_ALIASES, "side");
    const circle = pick(CIRCLE_ALIASES, "circle");
    if (!rsvp || !meal || !side || !circle) {
      result.errors.push({ line, error: "invalid_value" });
      return;
    }
    result.guests.push({
      firstName,
      lastName: get("last_name"),
      household: get("household"),
      ageGroupId: byName.get(get("age_group").toLowerCase()) ?? fallbackGroup,
      rsvp,
      meal,
      glutenFree: TRUE_VALUES.has(get("gluten_free").toLowerCase()),
      allergies: get("allergies"),
      side,
      circle,
      phone: get("phone"),
      email: get("email"),
      invitationSent: TRUE_VALUES.has(get("invitation_sent").toLowerCase()),
      notes: get("notes"),
      groupName: get("group"),
    });
  });
  return result;
}
