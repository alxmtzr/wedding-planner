import { describe, expect, it } from "vitest";
import { computeBudget, type BudgetOffer } from "./budget";
import { buildComparison } from "./comparison";
import { computeOffer } from "./offer";
import type { CostItem } from "./types";
import {
  buildVenuePackage,
  collectCategoryVenueItems,
  findVenueCategoryId,
} from "./venue-package";

function item(id: string, partial: Partial<CostItem>): CostItem {
  return {
    id,
    categoryId: "cat-loc",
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

describe("venue-centric cost packages, external add-ons & cross-category visibility", () => {
  const categories = [
    { id: "cat-loc", name: "Location", icon: "building-2", budgetCents: 1_500_000 },
    { id: "cat-food", name: "Catering & Essen", icon: "utensils", budgetCents: 600_000 },
    { id: "cat-decor", name: "Floristik & Deko", icon: "flower-2", budgetCents: 150_000 },
    { id: "cat-photo", name: "Fotografie", icon: "camera", budgetCents: 220_000 },
  ];
  const hc = { baby: 2, child: 20, adult: 97 };

  it("identifies the venue category reliably", () => {
    expect(findVenueCategoryId(categories)).toBe("cat-loc");
    expect(
      findVenueCategoryId([{ id: "x", name: "Trauringe", icon: "gem" }]),
    ).toBeNull();
  });

  it("combines venue quote + inline external items + venue-scoped offers for true side-by-side comparison", () => {
    // Venue A (Haus am See style): includes food & basic decor in-house
    const venueAItems: CostItem[] = [
      item("a-rent", { categoryId: "cat-loc", label: "Exklusivmiete", amountCents: 95_000 }),
      item("a-buffet", {
        categoryId: "cat-food",
        label: "Buffet-Pauschale",
        type: "per_person",
        amountCents: 5_500,
        groupPrices: { baby: 0, child: 2_750, adult: 5_500 },
      }), // 97*55 + 20*27.50 = 5,335 + 550 = 5,885 € (588,500)
      item("a-arch", { categoryId: "cat-decor", label: "Traubogen", amountCents: 27_000 }),
    ];
    const venueATotals = computeOffer(venueAItems, hc);

    // Venue B (Glashaus style): venue rent + inline external decor + standalone external caterer offer
    const venueBItems: CostItem[] = [
      item("b-rent", { categoryId: "cat-loc", label: "Grundmiete", amountCents: 54_000 }),
      item("b-ext-decor", {
        categoryId: "cat-decor",
        label: "Deko & Traubogen Miete",
        amountCents: 85_000,
        isExternal: true,
        vendorOrigin: "Deko-Verleih",
      }),
    ];
    const venueBTotals = computeOffer(venueBItems, hc);

    const extCatererTotals = computeOffer(
      [
        item("ext-food", {
          categoryId: "cat-food",
          label: "Hochzeitsbuffet extern",
          type: "per_person",
          amountCents: 4_800,
          groupPrices: { baby: 0, child: 2_400, adult: 4_800 },
        }), // 97*48 + 20*24 = 4,656 + 480 = 5,136 € (513,600)
      ],
      hc,
    );

    const pkgA = buildVenuePackage("venue-a", venueAItems, venueATotals, []);
    const pkgB = buildVenuePackage("venue-b", venueBItems, venueBTotals, [
      {
        id: "offer-caterer-b",
        categoryId: "cat-food",
        vendorName: "Partyservice Bodensee",
        status: "quoted",
        isSelected: true,
        totals: extCatererTotals,
      },
    ]);

    expect(pkgA.venueDirectCents).toBe(710_500);
    expect(pkgA.externalTotalCents).toBe(0);
    expect(pkgA.packageTotalCents).toBe(710_500);

    expect(pkgB.venueDirectCents).toBe(54_000);
    expect(pkgB.inlineExternalCents).toBe(85_000);
    expect(pkgB.linkedOffersCents).toBe(513_600);
    expect(pkgB.externalTotalCents).toBe(598_600);
    expect(pkgB.packageTotalCents).toBe(652_600);

    // Side-by-side comparison now compares complete venue packages apples-to-apples!
    const comp = buildComparison(
      [
        { id: "venue-a", totals: pkgA.mergedTotals },
        { id: "venue-b", totals: pkgB.mergedTotals },
      ],
      categories.map((c) => c.id),
    );
    expect(comp.uncoveredCategoryIds).toEqual([]);
    expect(comp.cheapestOfferIds).toEqual(["venue-b"]);
    expect(comp.differenceToCheapest["venue-a"]).toBe(710_500 - 652_600);

    // Cross-category visibility: Catering & Decor pages surface items entered inside Venues!
    const foodFromVenues = collectCategoryVenueItems("cat-food", [
      {
        id: "venue-a",
        vendorName: "Haus am See",
        status: "visited",
        isSelected: true,
        items: venueAItems,
        totals: venueATotals,
      },
      {
        id: "venue-b",
        vendorName: "Glashaus",
        status: "visited",
        isSelected: false,
        items: venueBItems,
        totals: venueBTotals,
      },
    ]);
    expect(foodFromVenues).toHaveLength(1);
    expect(foodFromVenues[0]?.venueName).toBe("Haus am See");
    expect(foodFromVenues[0]?.totalCents).toBe(588_500);
  });

  it("activates venue-scoped external offers in budget ONLY when their assigned venue is active", () => {
    const baseOffers: BudgetOffer[] = [
      {
        id: "venue-a",
        categoryId: "cat-loc",
        status: "visited" as const,
        isSelected: true,
        byCategory: { "cat-loc": 95_000, "cat-food": 588_500 },
      },
      {
        id: "venue-b",
        categoryId: "cat-loc",
        status: "visited" as const,
        isSelected: false,
        byCategory: { "cat-loc": 54_000 },
      },
      // Scoped strictly to venue-b -> MUST NOT count while venue-a is selected!
      {
        id: "caterer-for-b",
        categoryId: "cat-food",
        status: "quoted" as const,
        isSelected: true,
        venueOfferIds: ["venue-b"],
        byCategory: { "cat-food": 513_600 },
      },
      // General photographer (venueOfferIds = []) -> ALWAYS counts when selected!
      {
        id: "photo-general",
        categoryId: "cat-photo",
        status: "quoted" as const,
        isSelected: true,
        venueOfferIds: [],
        byCategory: { "cat-photo": 200_000 },
      },
    ];

    const whenASelected = computeBudget(2_000_000, categories, baseOffers, []);
    expect(whenASelected.plannedCents).toBe(95_000 + 588_500 + 200_000);
    expect(whenASelected.overlaps).toEqual([]);

    // Flip selection from Venue A to Venue B -> caterer-for-b automatically activates!
    const whenBSelected = computeBudget(
      2_000_000,
      categories,
      baseOffers.map((o) =>
        o.id === "venue-a"
          ? { ...o, isSelected: false }
          : o.id === "venue-b"
            ? { ...o, isSelected: true }
            : o,
      ),
      [],
    );
    expect(whenBSelected.plannedCents).toBe(54_000 + 513_600 + 200_000);
  });
});
