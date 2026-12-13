import { describe, expect, it } from "vitest";
import { formatMoney, parseMoney, roundCents, sumCents } from "./money";
import {
  adultHeadcount,
  resolveContributionCents,
  resolveHeadcount,
  totalHeadcount,
} from "./headcount";
import type { AgeGroup } from "./types";

describe("money", () => {
  it("rounds half away from zero", () => {
    expect(roundCents(1.5)).toBe(2);
    expect(roundCents(-1.5)).toBe(-2);
    expect(roundCents(1.49)).toBe(1);
    expect(roundCents(-0.4)).toBe(0);
    expect(Object.is(roundCents(-0.4), -0)).toBe(false);
  });

  it("sums cents", () => {
    expect(sumCents([100, 250, -50])).toBe(300);
    expect(sumCents([])).toBe(0);
  });

  it.each([
    ["85", 8500],
    ["85,50", 8550],
    ["1.234,56", 123456],
    ["1,234.56", 123456],
    ["1234.5", 123450],
    ["1.234", 123400],
    ["3.000 €", 300000],
    ["-20", -2000],
    ["0,005", 1],
  ])("parses %s", (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });

  it.each(["", "abc", "1,2,3", "12a"])("rejects %s", (input) => {
    expect(parseMoney(input)).toBeNull();
  });

  it("formats in German and English", () => {
    expect(formatMoney(123456, "de").replace(/\s/g, " ")).toBe("1.234,56 €");
    expect(formatMoney(123456, "en")).toBe("€1,234.56");
    expect(formatMoney(123456, "de", false).replace(/\s/g, " ")).toBe("1.235 €");
  });
});

const groups: AgeGroup[] = [
  { id: "baby", name: "Baby", sortOrder: 0, plannedCount: 2 },
  { id: "child", name: "Kind", sortOrder: 1, plannedCount: 10 },
  { id: "adult", name: "Erwachsener", sortOrder: 2, plannedCount: 80 },
];

describe("resolveHeadcount", () => {
  it("always starts at 0 when the guest list is empty (never uses detached planned counts)", () => {
    expect(resolveHeadcount({ mode: "guest_list", ageGroups: groups, guests: [] })).toEqual({
      baby: 0,
      child: 0,
      adult: 0,
    });
  });

  it("counts confirmed and pending guests in guest_list mode, excluding declined", () => {
    const hc = resolveHeadcount({
      mode: "guest_list",
      ageGroups: groups,
      guests: [
        { ageGroupId: "adult", rsvp: "yes" },
        { ageGroupId: "adult", rsvp: "pending" },
        { ageGroupId: "adult", rsvp: "no" },
        { ageGroupId: "child", rsvp: "yes" },
        { ageGroupId: "unknown-group", rsvp: "yes" },
      ],
    });
    expect(hc).toEqual({ baby: 0, child: 1, adult: 2 });
  });

  it("counts strictly confirmed (rsvp = yes) guests in confirmed_only mode", () => {
    const hc = resolveHeadcount({
      mode: "confirmed_only",
      ageGroups: groups,
      guests: [
        { ageGroupId: "adult", rsvp: "yes" },
        { ageGroupId: "adult", rsvp: "pending" },
        { ageGroupId: "adult", rsvp: "no" },
        { ageGroupId: "child", rsvp: "pending" },
        { ageGroupId: "baby", rsvp: "yes" },
      ],
    });
    expect(hc).toEqual({ baby: 1, child: 0, adult: 1 });
  });

  it("applies per-offer overrides for single groups on top of guest list counts", () => {
    const hc = resolveHeadcount({
      mode: "guest_list",
      ageGroups: groups,
      guests: [{ ageGroupId: "child", rsvp: "yes" }],
      offerOverride: { adult: 100, unknown: 5, child: -1 },
    });
    expect(hc).toEqual({ baby: 0, child: 1, adult: 100 });
  });

  it("sums the total", () => {
    expect(totalHeadcount({ a: 2, b: 3 })).toBe(5);
    expect(totalHeadcount({})).toBe(0);
  });

  it("counts adult guests and resolves per-guest vs flat contributions", () => {
    const hc = { baby: 2, child: 5, adult: 40 };
    expect(adultHeadcount(groups, hc)).toBe(40);
    expect(
      resolveContributionCents(
        { kind: "per_guest", amountCents: 5000, adultsOnly: true },
        groups,
        hc,
      ),
    ).toEqual({ totalCents: 200_000, guestCount: 40 });
    expect(
      resolveContributionCents(
        { kind: "per_guest", amountCents: 5000, adultsOnly: false },
        groups,
        hc,
      ),
    ).toEqual({ totalCents: 235_000, guestCount: 47 });
    expect(
      resolveContributionCents({ kind: "flat", amountCents: 300_000 }, groups, hc),
    ).toEqual({ totalCents: 300_000, guestCount: null });
  });
});
