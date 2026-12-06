import { describe, expect, it } from "vitest";
import { computeBudget, type BudgetOffer } from "./budget";
import { buildComparison } from "./comparison";
import {
  buildPresetGroupPrices,
  detectPerPersonPricingMode,
  resolveHeadcount,
} from "./headcount";
import { parseMoney } from "./money";
import { computeOffer } from "./offer";
import type { AgeGroup, CostItem } from "./types";

function makeItem(id: string, partial: Partial<CostItem>): CostItem {
  return {
    id,
    categoryId: "location",
    label: id,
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

describe("end-to-end wedding financial audit & anti-surprise invariants", () => {
  const ageGroups: AgeGroup[] = [
    { id: "baby", name: "Baby", sortOrder: 0, plannedCount: 0 },
    { id: "child", name: "Kind", sortOrder: 1, plannedCount: 6 },
    { id: "adult", name: "Erwachsener", sortOrder: 2, plannedCount: 70 },
  ];

  // 109 expected guests: 60 confirmed adults + 29 pending adults (= 89), 19 confirmed children, 1 confirmed baby (+ 3 declined adults excluded!)
  const realGuestList = [
    ...Array.from({ length: 60 }, () => ({ ageGroupId: "adult", rsvp: "yes" as const })),
    ...Array.from({ length: 29 }, () => ({ ageGroupId: "adult", rsvp: "pending" as const })),
    ...Array.from({ length: 3 }, () => ({ ageGroupId: "adult", rsvp: "no" as const })),
    ...Array.from({ length: 19 }, () => ({ ageGroupId: "child", rsvp: "yes" as const })),
    { ageGroupId: "baby", rsvp: "yes" as const },
  ];

  it("parses Bodensee/DACH/EN currency strings without turning quotes into 0 €", () => {
    expect(parseMoney("2'950")).toBe(295_000);
    expect(parseMoney("2'950.50")).toBe(295_050);
    expect(parseMoney("2’500,00 €")).toBe(250_000);
    expect(parseMoney("1 800,00")).toBe(180_000);
    expect(parseMoney("12.769,00 €")).toBe(1_276_900);
    expect(parseMoney("1,000,000")).toBe(100_000_000);
    expect(parseMoney("0")).toBe(0);
    expect(parseMoney("0,00")).toBe(0);
  });

  it("computes exact cent-accurate venue totals across Expected Guest List (109) vs Live Confirmed Only (80) vs minimum-adult override", () => {
    const venueItems: CostItem[] = [
      makeItem("rent", { categoryId: "location", type: "flat", amountCents: 295_000 }),
      makeItem("cleaning", { categoryId: "location", type: "flat", amountCents: 0 }),
      makeItem("menu", {
        categoryId: "catering",
        type: "per_person",
        amountCents: 4_500,
        groupPrices: { adult: 4_500, child: 2_250, baby: 0 },
      }),
      makeItem("canapes", {
        categoryId: "catering",
        type: "per_person",
        amountCents: 1_400,
        groupPrices: { adult: 1_400, child: 700, baby: 0 },
        isOptional: true,
        isEnabled: true,
      }),
      makeItem("drinks", {
        categoryId: "drinks",
        type: "per_person",
        amountCents: 7_600,
        groupPrices: { adult: 7_600, child: 3_200, baby: 0 },
      }),
      makeItem("overtime", {
        categoryId: "location",
        type: "per_hour",
        amountCents: 25_000,
        quantity: 2,
        isOptional: true,
        isEnabled: false,
      }),
    ];

    // 1. Live Confirmed-Only mode (60 yes adults, 19 yes kids, 1 yes baby = 80 confirmed guests):
    // Rent: 2950.00
    // Menu: 60*45 + 19*22.50 = 2700 + 427.50 = 3127.50
    // Canapés: 60*14 + 19*7 = 840 + 133 = 973.00
    // Drinks: 60*76 + 19*32 = 4560 + 608 = 5168.00
    // Total = 12,218.50 € (1,221,850 cents)
    const confirmedHc = resolveHeadcount({
      mode: "confirmed_only",
      ageGroups,
      guests: realGuestList,
    });
    const confirmedTotals = computeOffer(venueItems, confirmedHc, 130);
    expect(confirmedTotals.headcount).toBe(80);
    expect(confirmedTotals.totalCents).toBe(1_221_850);
    expect(confirmedTotals.overCapacity).toBe(false);

    // 2. Live Guest List mode (89 adults, 19 kids, 1 baby = 109 expected; 3 declined excluded!):
    // Rent: 2950.00
    // Menu: 89*45 + 19*22.50 + 1*0 = 4005 + 427.50 = 4432.50
    // Canapés: 89*14 + 19*7 + 1*0 = 1246 + 133 = 1379.00
    // Drinks: 89*76 + 19*32 + 1*0 = 6764 + 608 = 7372.00
    // Total = 16,133.50 € (1,613,350 cents)
    const liveHc = resolveHeadcount({ mode: "guest_list", ageGroups, guests: realGuestList });
    const liveTotals = computeOffer(venueItems, liveHc, 130);
    expect(liveTotals.headcount).toBe(109);
    expect(liveTotals.totalCents).toBe(1_613_350);
    expect(liveTotals.byCategory).toEqual({
      location: 295_000,
      catering: 581_150,
      drinks: 737_200,
    });

    // 3. Minimum 100-adult guarantee override on the offer:
    const minAdultHc = resolveHeadcount({
      mode: "guest_list",
      ageGroups,
      guests: realGuestList,
      offerOverride: { adult: 100 },
    });
    const minAdultTotals = computeOffer(venueItems, minAdultHc, 115);
    // +11 adults * (45 + 14 + 76 = 135 €) = +1,485.00 € -> 17,618.50 €
    expect(minAdultTotals.headcount).toBe(120);
    expect(minAdultTotals.totalCents).toBe(1_761_850);
    expect(minAdultTotals.overCapacity).toBe(true);
  });

  it("scopes percentage surcharges and percentage discounts strictly to selected categories and handles quantity = 0", () => {
    const hc = { adult: 80 };
    const items: CostItem[] = [
      makeItem("hall", { categoryId: "location", type: "flat", amountCents: 300_000 }),
      makeItem("food", { categoryId: "catering", type: "per_person", amountCents: 6_000 }), // 4,800 €
      makeItem("zeroHours", { categoryId: "location", type: "per_hour", amountCents: 25_000, quantity: 0 }),
      // +10% service fee ONLY on catering (480 €), NOT on hall!
      makeItem("service", {
        categoryId: "catering",
        type: "percentage",
        percent: 10,
        percentBaseCategoryIds: ["catering"],
      }),
      // -10% early-bird discount ONLY on location (-300 €), NOT on catering!
      makeItem("earlyBird", {
        categoryId: "location",
        type: "discount",
        percent: 10,
        percentBaseCategoryIds: ["location"],
      }),
    ];

    const res = computeOffer(items, hc);
    expect(res.items.find((i) => i.itemId === "zeroHours")!.amountCents).toBe(0);
    expect(res.items.find((i) => i.itemId === "service")!.amountCents).toBe(48_000);
    expect(res.items.find((i) => i.itemId === "earlyBird")!.amountCents).toBe(-30_000);
    // 3000 - 300 + 4800 + 480 = 7,980.00 €
    expect(res.totalCents).toBe(798_000);
  });

  it("never lets an overpayment on Vendor A hide an unpaid invoice on Vendor B", () => {
    const categories = [
      { id: "location", budgetCents: 1_000_000 },
      { id: "photo", budgetCents: 250_000 },
      { id: "music", budgetCents: 150_000 },
    ];
    const offers: BudgetOffer[] = [
      // Photographer quoted 2,000 €, but couple added extra album and paid 2,600 € (+600 € over quote)
      {
        id: "photo1",
        categoryId: "photo",
        status: "booked" as const,
        isSelected: true,
        byCategory: { photo: 200_000 },
      },
      // DJ quoted 1,500 €, €0 paid yet -> couple STILL OWES 1,500 €!
      {
        id: "dj1",
        categoryId: "music",
        status: "booked" as const,
        isSelected: true,
        byCategory: { music: 150_000 },
      },
      // Venue quoted 8,000 €, 2,000 € deposit paid -> 6,000 € open on venue
      {
        id: "venue1",
        categoryId: "location",
        status: "booked" as const,
        isSelected: true,
        byCategory: { location: 800_000 },
      },
    ];
    const payments = [
      { offerId: "photo1", amountCents: 260_000, paidAt: "2027-05-01" },
      { offerId: "venue1", amountCents: 200_000, paidAt: "2027-02-01" },
      { offerId: "venue1", amountCents: 600_000, paidAt: null },
    ];

    const summary = computeBudget(1_300_000, categories, offers, payments);
    expect(summary.bookedCents).toBe(1_150_000);
    expect(summary.paidCents).toBe(460_000);
    // Open MUST be computed per offer: photo (0) + dj (1,500 €) + venue (6,000 €) = 7,500 €
    // (Previously naive max(0, booked - paid) yielded 6,900 €, hiding 600 € owed to DJ/Venue!)
    expect(summary.openCents).toBe(750_000);
  });

  it("computes deterministic Adults-Only and Half-Price-Kids presets without confusing counts for euro prices", () => {
    const hc119 = { baby: 2, child: 20, adult: 97 };

    const sektPrices = buildPresetGroupPrices("adults_only", 850, ageGroups);
    expect(sektPrices).toEqual({ baby: 0, child: 0, adult: 850 });
    expect(detectPerPersonPricingMode(850, sektPrices, ageGroups)).toBe("adults_only");

    const longdrinkPrices = buildPresetGroupPrices("adults_only", 1_750, ageGroups);
    expect(longdrinkPrices).toEqual({ baby: 0, child: 0, adult: 1_750 });

    const spritzPrices = buildPresetGroupPrices("adults_only", 1_550, ageGroups);
    expect(spritzPrices).toEqual({ baby: 0, child: 0, adult: 1_550 });

    const halfKidsMenu = buildPresetGroupPrices("half_kids", 5_900, ageGroups);
    expect(halfKidsMenu).toEqual({ baby: 0, child: 2_950, adult: 5_900 });
    expect(detectPerPersonPricingMode(5_900, halfKidsMenu, ageGroups)).toBe("half_kids");

    const totals = computeOffer(
      [
        makeItem("sekt", { type: "per_person", amountCents: 850, groupPrices: sektPrices }),
        makeItem("longdrinks", {
          type: "per_person",
          amountCents: 1_750,
          groupPrices: longdrinkPrices,
        }),
        makeItem("spritz", { type: "per_person", amountCents: 1_550, groupPrices: spritzPrices }),
      ],
      hc119,
    );

    // 97 * 8.50 € = 824.50 € | 97 * 17.50 € = 1,697.50 € | 97 * 15.50 € = 1,503.50 €
    expect(totals.items.find((i) => i.itemId === "sekt")!.amountCents).toBe(82_450);
    expect(totals.items.find((i) => i.itemId === "longdrinks")!.amountCents).toBe(169_750);
    expect(totals.items.find((i) => i.itemId === "spritz")!.amountCents).toBe(150_350);
    expect(totals.totalCents).toBe(402_550);
  });

  it("compares full-service venue vs dry-hire venue apples-to-apples without double-counting", () => {
    const hc = { baby: 1, child: 19, adult: 89 };
    const fullService = computeOffer(
      [
        makeItem("fs-rent", { categoryId: "location", amountCents: 295_000 }),
        makeItem("fs-food", {
          categoryId: "catering",
          type: "per_person",
          amountCents: 5_900,
          groupPrices: { adult: 5_900, child: 2_950, baby: 0 },
        }),
        makeItem("fs-drinks", {
          categoryId: "drinks",
          type: "per_person",
          amountCents: 7_600,
          groupPrices: { adult: 7_600, child: 3_200, baby: 0 },
        }),
        makeItem("fs-music", { categoryId: "music", amountCents: 0 }),
      ],
      hc,
    );
    const dryHire = computeOffer(
      [makeItem("dh-rent", { categoryId: "location", amountCents: 205_000 })],
      hc,
    );

    const comp = buildComparison(
      [
        { id: "fullService", totals: fullService },
        { id: "dryHire", totals: dryHire },
      ],
      ["location", "catering", "drinks", "music"],
      {
        externalCategoryCosts: {
          catering: 600_000,
          drinks: 550_000,
          music: 60_000,
        },
      },
    );

    expect(comp.uncoveredCategoryIds).toEqual(["catering", "drinks", "music"]);
    expect(comp.externalAddOnTotals).toEqual({ fullService: 0, dryHire: 1_210_000 });
    expect(comp.effectiveTotals.dryHire).toBe(205_000 + 1_210_000);
    expect(comp.effectiveTotals.fullService).toBe(fullService.totalCents);
  });
});
