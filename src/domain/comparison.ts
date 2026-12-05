import type { OfferTotals } from "./offer";
import type { Cents, Id } from "./types";

export interface ComparisonOffer {
  id: Id;
  totals: OfferTotals;
}

export interface ComparisonRow {
  categoryId: Id;
  /** Amount per offer id; null if the offer has no item in this category. */
  cells: Record<Id, Cents | null>;
  /** Offer ids with the lowest amount in this row (only among offers that have a value). */
  lowestOfferIds: Id[];
}

export interface ComparisonTable {
  rows: ComparisonRow[];
  totals: Record<Id, Cents>;
  perGuest: Record<Id, Cents | null>;
  /** Offer ids with the lowest total. Empty if fewer than two offers are compared. */
  cheapestOfferIds: Id[];
  /** Difference between each offer total and the cheapest total. */
  differenceToCheapest: Record<Id, Cents>;
}

function lowestIds(values: Record<Id, Cents | null>): Id[] {
  const present = Object.entries(values).filter((e): e is [Id, Cents] => e[1] !== null);
  if (present.length < 2) return [];
  const min = Math.min(...present.map(([, v]) => v));
  return present.filter(([, v]) => v === min).map(([id]) => id);
}

/**
 * Builds a side-by-side comparison. Rows are aligned by item category, so e.g. the food
 * part of a location package lines up with the food part of another location.
 * @param categoryOrder category ids in display order; unknown categories are appended.
 */
export function buildComparison(
  offers: readonly ComparisonOffer[],
  categoryOrder: readonly Id[],
): ComparisonTable {
  const used = new Set<Id>();
  for (const o of offers) for (const c of Object.keys(o.totals.byCategory)) used.add(c);
  const orderedCategories = [
    ...categoryOrder.filter((c) => used.has(c)),
    ...[...used].filter((c) => !categoryOrder.includes(c)),
  ];

  const rows = orderedCategories.map((categoryId) => {
    const cells: Record<Id, Cents | null> = {};
    for (const o of offers) cells[o.id] = o.totals.byCategory[categoryId] ?? null;
    return { categoryId, cells, lowestOfferIds: lowestIds(cells) };
  });

  const totals: Record<Id, Cents> = {};
  const perGuest: Record<Id, Cents | null> = {};
  for (const o of offers) {
    totals[o.id] = o.totals.totalCents;
    perGuest[o.id] = o.totals.perGuestCents;
  }
  const cheapestOfferIds = lowestIds(totals);
  const min = offers.length ? Math.min(...Object.values(totals)) : 0;
  const differenceToCheapest: Record<Id, Cents> = {};
  for (const o of offers) differenceToCheapest[o.id] = totals[o.id] - min;

  return { rows, totals, perGuest, cheapestOfferIds, differenceToCheapest };
}
