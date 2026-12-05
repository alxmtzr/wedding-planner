import { describe, expect, it } from "vitest";
import { computeBaseItem, computeOffer } from "./offer";
import { buildComparison } from "./comparison";
import type { CostItem } from "./types";

let seq = 0;
function item(partial: Partial<CostItem>): CostItem {
  seq += 1;
  return {
    id: `i${seq}`,
    categoryId: "location",
    label: "Item",
    type: "flat",
    amountCents: 0,
    quantity: 1,
    percent: 0,
    percentBaseCategoryIds: [],
    groupPrices: null,
    isOptional: false,
    isEnabled: true,
    ...partial,
  };
}

const headcount = { baby: 2, child: 10, adult: 80 };

describe("computeBaseItem", () => {
  it("returns flat amounts unchanged", () => {
    expect(computeBaseItem(item({ amountCents: 300000 }), headcount)).toBe(300000);
  });

  it("uses one unit price for all age groups by default", () => {
    const i = item({ type: "per_person", amountCents: 8500 });
    expect(computeBaseItem(i, headcount)).toBe(8500 * 92);
  });

  it("uses per-group prices where set and the unit price elsewhere", () => {
    const i = item({ type: "per_person", amountCents: 8500, groupPrices: { baby: 0, child: 4250 } });
    expect(computeBaseItem(i, headcount)).toBe(0 * 2 + 4250 * 10 + 8500 * 80);
  });

  it("multiplies hourly rates and unit prices with fractional quantities", () => {
    expect(computeBaseItem(item({ type: "per_hour", amountCents: 15000, quantity: 6.5 }), headcount)).toBe(97500);
    expect(computeBaseItem(item({ type: "per_unit", amountCents: 333, quantity: 3 }), headcount)).toBe(999);
    expect(computeBaseItem(item({ type: "per_unit", amountCents: 1, quantity: 0.5 }), headcount)).toBe(1);
  });

  it("rejects non-base types", () => {
    expect(() => computeBaseItem(item({ type: "percentage" }), headcount)).toThrow();
  });
});

describe("computeOffer", () => {
  it("sums items, groups by item category and computes cost per guest", () => {
    const totals = computeOffer(
      [
        item({ categoryId: "location", amountCents: 300000 }),
        item({ categoryId: "catering", type: "per_person", amountCents: 8500 }),
      ],
      headcount,
    );
    expect(totals.totalCents).toBe(300000 + 782000);
    expect(totals.byCategory).toEqual({ location: 300000, catering: 782000 });
    expect(totals.headcount).toBe(92);
    expect(totals.perGuestCents).toBe(Math.round(1082000 / 92));
  });

  it("excludes optional items that are switched off but still reports their amount", () => {
    const photobooth = item({ amountCents: 40000, isOptional: true, isEnabled: false });
    const totals = computeOffer([item({ amountCents: 100000 }), photobooth], headcount);
    expect(totals.totalCents).toBe(100000);
    const r = totals.items.find((x) => x.itemId === photobooth.id)!;
    expect(r).toMatchObject({ amountCents: 40000, counted: false });
  });

  it("includes optional items that are switched on", () => {
    const totals = computeOffer(
      [item({ amountCents: 100000 }), item({ amountCents: 40000, isOptional: true, isEnabled: true })],
      headcount,
    );
    expect(totals.totalCents).toBe(140000);
  });

  it("applies percentage surcharges to all counted base items", () => {
    const totals = computeOffer(
      [
        item({ amountCents: 100000 }),
        item({ amountCents: 50000, isOptional: true, isEnabled: false }),
        item({ type: "percentage", percent: 10, categoryId: "service" }),
      ],
      headcount,
    );
    expect(totals.totalCents).toBe(110000);
    expect(totals.byCategory.service).toBe(10000);
  });

  it("limits percentage surcharges to base categories", () => {
    const totals = computeOffer(
      [
        item({ categoryId: "location", amountCents: 300000 }),
        item({ categoryId: "catering", amountCents: 100000 }),
        item({ categoryId: "drinks", amountCents: 50000 }),
        item({ type: "percentage", percent: 10, percentBaseCategoryIds: ["catering", "drinks"] }),
      ],
      headcount,
    );
    expect(totals.totalCents).toBe(450000 + 15000);
  });

  it("does not apply surcharges to other surcharges or discounts", () => {
    const totals = computeOffer(
      [
        item({ amountCents: 100000 }),
        item({ type: "percentage", percent: 10 }),
        item({ type: "percentage", percent: 5 }),
        item({ type: "discount", amountCents: 2000 }),
      ],
      headcount,
    );
    expect(totals.totalCents).toBe(100000 + 10000 + 5000 - 2000);
  });

  it("supports fixed and percentage discounts", () => {
    const fixed = item({ type: "discount", amountCents: 5000 });
    const negativeInput = item({ type: "discount", amountCents: -1000 });
    const pct = item({ type: "discount", percent: 5 });
    const totals = computeOffer([item({ amountCents: 100000 }), fixed, negativeInput, pct], headcount);
    expect(totals.items.find((x) => x.itemId === fixed.id)!.amountCents).toBe(-5000);
    expect(totals.items.find((x) => x.itemId === negativeInput.id)!.amountCents).toBe(-1000);
    expect(totals.items.find((x) => x.itemId === pct.id)!.amountCents).toBe(-5000);
    expect(totals.totalCents).toBe(89000);
  });

  it("returns zero (not -0) for empty discounts", () => {
    const d = item({ type: "discount" });
    const totals = computeOffer([d], headcount);
    expect(Object.is(totals.items[0].amountCents, 0)).toBe(true);
  });

  it("ignores switched-off optional surcharges and discounts", () => {
    const totals = computeOffer(
      [
        item({ amountCents: 100000 }),
        item({ type: "percentage", percent: 10, isOptional: true, isEnabled: false }),
        item({ type: "discount", amountCents: 500, isOptional: true, isEnabled: false }),
      ],
      headcount,
    );
    expect(totals.totalCents).toBe(100000);
  });

  it("rounds percentage amounts to the cent", () => {
    const totals = computeOffer(
      [item({ amountCents: 333 }), item({ type: "percentage", percent: 10 })],
      headcount,
    );
    expect(totals.totalCents).toBe(333 + 33);
  });

  it("returns null cost per guest without guests", () => {
    const totals = computeOffer([item({ amountCents: 100 })], { adult: 0 });
    expect(totals.perGuestCents).toBeNull();
  });

  it("flags capacity overruns", () => {
    expect(computeOffer([], headcount, 80).overCapacity).toBe(true);
    expect(computeOffer([], headcount, 92).overCapacity).toBe(false);
    expect(computeOffer([], headcount, null).overCapacity).toBe(false);
    expect(computeOffer([], headcount, 0).overCapacity).toBe(false);
  });

  it("keeps the original item order", () => {
    const a = item({ type: "percentage", percent: 10 });
    const b = item({ amountCents: 100 });
    expect(computeOffer([a, b], headcount).items.map((x) => x.itemId)).toEqual([a.id, b.id]);
  });
});

describe("buildComparison", () => {
  const castle = computeOffer(
    [
      item({ categoryId: "location", amountCents: 300000 }),
      item({ categoryId: "catering", type: "per_person", amountCents: 8500 }),
    ],
    headcount,
  );
  const farm = computeOffer(
    [
      item({ categoryId: "location", amountCents: 450000 }),
      item({ categoryId: "drinks", amountCents: 100000 }),
    ],
    headcount,
  );

  it("aligns rows by item category in the given order", () => {
    const table = buildComparison(
      [
        { id: "castle", totals: castle },
        { id: "farm", totals: farm },
      ],
      ["drinks", "location"],
    );
    expect(table.rows.map((r) => r.categoryId)).toEqual(["drinks", "location", "catering"]);
    expect(table.rows[0].cells).toEqual({ castle: null, farm: 100000 });
    expect(table.rows[1].lowestOfferIds).toEqual(["castle"]);
    // A row where only one offer has a value has no "lowest" highlight.
    expect(table.rows[0].lowestOfferIds).toEqual([]);
  });

  it("finds the cheapest offer and the differences", () => {
    const table = buildComparison(
      [
        { id: "castle", totals: castle },
        { id: "farm", totals: farm },
      ],
      [],
    );
    expect(table.totals).toEqual({ castle: 1082000, farm: 550000 });
    expect(table.cheapestOfferIds).toEqual(["farm"]);
    expect(table.differenceToCheapest).toEqual({ castle: 532000, farm: 0 });
    expect(table.perGuest.farm).toBe(Math.round(550000 / 92));
  });

  it("reports ties and handles single or empty comparisons", () => {
    const same = buildComparison(
      [
        { id: "a", totals: farm },
        { id: "b", totals: farm },
      ],
      [],
    );
    expect(same.cheapestOfferIds).toEqual(["a", "b"]);
    expect(buildComparison([{ id: "a", totals: farm }], []).cheapestOfferIds).toEqual([]);
    expect(buildComparison([], []).rows).toEqual([]);
  });

  it("handles venue-included perks (0 €), surcharges and external fallback costs", () => {
    const villa = computeOffer(
      [
        item({ categoryId: "location", label: "Saalmiete", amountCents: 350000 }),
        item({ categoryId: "catering", label: "Haus-Menü", amountCents: 760000 }),
        item({ categoryId: "music", label: "Musikanlage", amountCents: 0 }),
        item({ categoryId: "photo", label: "Fotoecke", amountCents: 35000 }),
      ],
      headcount,
    );
    const barn = computeOffer(
      [
        item({ categoryId: "location", label: "Scheune", amountCents: 420000 }),
        item({ categoryId: "photo", label: "Fotobox inklusive", amountCents: 0 }),
      ],
      headcount,
    );

    // Without external fallbacks: tracks uncovered categories and highlights 0 € included perks.
    const raw = buildComparison(
      [
        { id: "villa", totals: villa },
        { id: "barn", totals: barn },
      ],
      ["location", "catering", "music", "photo"],
    );
    expect(raw.uncoveredCategoryIds).toEqual(["catering", "music"]);
    const musicRow = raw.rows.find((r) => r.categoryId === "music")!;
    expect(musicRow.cells).toEqual({ villa: 0, barn: null });
    expect(musicRow.itemLabels).toEqual({ villa: ["Musikanlage"], barn: [] });
    expect(musicRow.lowestOfferIds).toEqual(["villa"]);

    const photoRow = raw.rows.find((r) => r.categoryId === "photo")!;
    expect(photoRow.cells).toEqual({ villa: 35000, barn: 0 });
    expect(photoRow.lowestOfferIds).toEqual(["barn"]);

    // With external fallback costs for missing categories (catering 8000 €, sound system 400 €):
    // barn becomes 4200 + 8000 + 400 = 12600 € vs villa 11450 € -> villa is genuinely cheaper!
    const fair = buildComparison(
      [
        { id: "villa", totals: villa },
        { id: "barn", totals: barn },
      ],
      ["location", "catering", "music", "photo"],
      { externalCategoryCosts: { catering: 800000, music: 40000 } },
    );
    expect(fair.externalAddOnTotals).toEqual({ villa: 0, barn: 840000 });
    expect(fair.effectiveTotals).toEqual({ villa: 1145000, barn: 1260000 });
    expect(fair.cheapestOfferIds).toEqual(["villa"]);
    expect(fair.differenceToCheapest).toEqual({ villa: 0, barn: 115000 });

    // Zero-headcount edge case for effectivePerGuest.
    const noGuests = computeOffer([item({ categoryId: "location", amountCents: 100 })], { adult: 0 });
    const zeroTable = buildComparison([{ id: "x", totals: noGuests }], []);
    expect(zeroTable.effectivePerGuest.x).toBeNull();
  });
});
