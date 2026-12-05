import { describe, expect, it } from "vitest";
import { detectDelimiter, guestsToCsv, parseCsvRows, parseGuestCsv, type CsvGuest } from "./csv";
import type { AgeGroup } from "./types";

const groups: AgeGroup[] = [
  { id: "baby", name: "Baby", sortOrder: 0, plannedCount: 0 },
  { id: "child", name: "Kind", sortOrder: 1, plannedCount: 0 },
  { id: "adult", name: "Erwachsener", sortOrder: 2, plannedCount: 0 },
];

const anna: CsvGuest = {
  firstName: "Anna",
  lastName: "Müller",
  household: "Familie Müller",
  ageGroupId: "adult",
  rsvp: "yes",
  meal: "vegetarian",
  glutenFree: true,
  allergies: "Nüsse; Soja",
  side: "bride",
  circle: "family",
  phone: "+49 170 123",
  email: "anna@example.com",
  invitationSent: true,
  notes: 'Sagt "Hallo"\nzweite Zeile',
  groupName: "Familie Braut",
};

describe("csv", () => {
  it("round-trips guests including quotes, delimiters and line breaks", () => {
    const csv = guestsToCsv([anna, { ...anna, firstName: "Mia", ageGroupId: "child", glutenFree: false }], groups);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const parsed = parseGuestCsv(csv, groups);
    expect(parsed.errors).toEqual([]);
    expect(parsed.guests).toEqual([anna, { ...anna, firstName: "Mia", ageGroupId: "child", glutenFree: false }]);
  });

  it("detects delimiters", () => {
    expect(detectDelimiter("a,b,c\n1,2,3")).toBe(",");
    expect(detectDelimiter("a;b\n")).toBe(";");
    expect(detectDelimiter("a\tb")).toBe("\t");
    expect(detectDelimiter("single")).toBe(";");
  });

  it("parses CRLF and trailing empty lines", () => {
    expect(parseCsvRows("a;b\r\n1;2\r\n\r\n", ";")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parseCsvRows("a;b\n1;", ";")).toEqual([
      ["a", "b"],
      ["1", ""],
    ]);
  });

  it("accepts German labels, minimal columns and falls back to the last age group", () => {
    const csv = "first_name,last_name,age_group,rsvp,meal,side,circle,gluten_free\nOtto,Meier,Unbekannt,zugesagt,vegetarisch,Bräutigam,Kollegen,ja\nPia,,baby,,,,,";
    const parsed = parseGuestCsv(csv, groups);
    expect(parsed.errors).toEqual([]);
    expect(parsed.guests[0]).toMatchObject({
      firstName: "Otto",
      ageGroupId: "adult",
      rsvp: "yes",
      meal: "vegetarian",
      side: "groom",
      circle: "colleagues",
      glutenFree: true,
      household: "",
    });
    expect(parsed.guests[1]).toMatchObject({ ageGroupId: "baby", rsvp: "pending", meal: "unknown", side: "both", circle: "other" });
  });

  it("reports row errors without aborting the import", () => {
    const csv = "first_name;rsvp\n;yes\nAnna;maybe\nBen;no";
    const parsed = parseGuestCsv(csv, groups);
    expect(parsed.errors).toEqual([
      { line: 2, error: "missing_first_name" },
      { line: 3, error: "invalid_value" },
    ]);
    expect(parsed.guests.map((g) => g.firstName)).toEqual(["Ben"]);
  });

  it("rejects files without a first_name column and handles empty input", () => {
    expect(parseGuestCsv("name;x\nA;b", groups).errors).toEqual([{ line: 1, error: "missing_first_name_column" }]);
    expect(parseGuestCsv("", groups)).toEqual({ guests: [], errors: [] });
  });

  it("exports unknown age groups as empty cells", () => {
    const csv = guestsToCsv([{ ...anna, ageGroupId: "gone", notes: "" }], groups);
    expect(csv.split("\r\n")[1].split(";")[3]).toBe("");
  });
});
