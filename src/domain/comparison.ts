import { roundCents } from "./money";
import type { OfferTotals } from "./offer";
import type { Cents, Id } from "./types";

export interface ComparisonOffer {
  id: Id;
  totals: OfferTotals;
}

export interface ComparisonOptions {
  /**
   * Optional external fallback costs per category (e.g. from selected external vendors
   * or category budgets). When an offer does not include a category that another compared
   * offer provides, this fallback is added to compute an apples-to-apples effective total.
   */
  externalCategoryCosts?: Record<Id, Cents>;
}

export interface ComparisonRow {
  categoryId: Id;
  /** Amount per offer id; 0 = included at no extra cost, null = not provided by this offer. */
  cells: Record<Id, Cents | null>;
  /** Labels of counted items in this category per offer (e.g. ["Musikanlage", "Fotoecke"]). */
  itemLabels: Record<Id, string[]>;
  /** External fallback cost applied where an offer does not provide this category. */
  externalCells: Record<Id, Cents | null>;
  /** Offer ids with the best/lowest effective cost in this row. */
  lowestOfferIds: Id[];
}

export interface ComparisonTable {
  rows: ComparisonRow[];
  /** Categories provided by some offers in the comparison but missing from others. */
  uncoveredCategoryIds: Id[];
  /** Raw offer totals without external fallbacks. */
  totals: Record<Id, Cents>;
  perGuest: Record<Id, Cents | null>;
  /** Sum of external fallback costs added per offer for missing categories. */
  externalAddOnTotals: Record<Id, Cents>;
  /** Effective comparable total (offer total + external fallbacks for missing categories). */
  effectiveTotals: Record<Id, Cents>;
  effectivePerGuest: Record<Id, Cents | null>;
  /** Offer ids with the lowest effective total. Empty if fewer than two offers are compared. */
  cheapestOfferIds: Id[];
  /** Difference between each offer's effective total and the cheapest effective total. */
  differenceToCheapest: Record<Id, Cents>;
}

function lowestRowIds(
  cells: Record<Id, Cents | null>,
  externalCells: Record<Id, Cents | null>,
  offerCount: number,
): Id[] {
  if (offerCount < 2) return [];
  const effectiveEntries: [Id, Cents][] = [];
  let hasMissingWithoutFallback = false;

  for (const [id, raw] of Object.entries(cells)) {
    const eff = raw ?? externalCells[id];
    if (eff !== null && eff !== undefined) {
      effectiveEntries.push([id, eff]);
    } else {
      hasMissingWithoutFallback = true;
    }
  }

  if (effectiveEntries.length === 0) return [];
  const min = Math.min(...effectiveEntries.map(([, v]) => v));

  // Highlight when at least two offers have comparable values, OR when an offer includes
  // the feature at no extra cost (0 €) while another offer does not include it at all.
  if (effectiveEntries.length < 2 && !(min <= 0 && hasMissingWithoutFallback)) {
    return [];
  }
  return effectiveEntries.filter(([, v]) => v === min).map(([id]) => id);
}

function lowestTotalIds(values: Record<Id, Cents>): Id[] {
  const entries = Object.entries(values);
  if (entries.length < 2) return [];
  const min = Math.min(...entries.map(([, v]) => v));
  return entries.filter(([, v]) => v === min).map(([id]) => id);
}

/**
 * Builds a side-by-side comparison. Rows are aligned by item category, so venue-provided
 * services (catering, sound system, photo booth — free or with surcharge) align with
 * competing offers and optionally fill missing categories with external vendor costs.
 */
export function buildComparison(
  offers: readonly ComparisonOffer[],
  categoryOrder: readonly Id[],
  options: ComparisonOptions = {},
): ComparisonTable {
  const used = new Set<Id>();
  for (const o of offers) for (const c of Object.keys(o.totals.byCategory)) used.add(c);
  const orderedCategories = [
    ...categoryOrder.filter((c) => used.has(c)),
    ...[...used].filter((c) => !categoryOrder.includes(c)),
  ];

  const externalMap = options.externalCategoryCosts ?? {};
  const uncoveredCategoryIds: Id[] = [];
  const externalAddOnTotals: Record<Id, Cents> = {};
  for (const o of offers) externalAddOnTotals[o.id] = 0;

  const rows: ComparisonRow[] = orderedCategories.map((categoryId) => {
    const cells: Record<Id, Cents | null> = {};
    const itemLabels: Record<Id, string[]> = {};
    const externalCells: Record<Id, Cents | null> = {};
    let missingCount = 0;

    for (const o of offers) {
      const val = o.totals.byCategory[categoryId] ?? null;
      cells[o.id] = val;
      itemLabels[o.id] = o.totals.labelsByCategory[categoryId] ?? [];
      if (val === null) {
        missingCount += 1;
        const ext = externalMap[categoryId];
        if (typeof ext === "number" && ext > 0) {
          externalCells[o.id] = ext;
          externalAddOnTotals[o.id] += ext;
        } else {
          externalCells[o.id] = null;
        }
      } else {
        externalCells[o.id] = null;
      }
    }

    if (offers.length >= 2 && missingCount > 0 && missingCount < offers.length) {
      uncoveredCategoryIds.push(categoryId);
    }

    return {
      categoryId,
      cells,
      itemLabels,
      externalCells,
      lowestOfferIds: lowestRowIds(cells, externalCells, offers.length),
    };
  });

  const totals: Record<Id, Cents> = {};
  const perGuest: Record<Id, Cents | null> = {};
  const effectiveTotals: Record<Id, Cents> = {};
  const effectivePerGuest: Record<Id, Cents | null> = {};

  for (const o of offers) {
    totals[o.id] = o.totals.totalCents;
    perGuest[o.id] = o.totals.perGuestCents;
    const eff = o.totals.totalCents + externalAddOnTotals[o.id];
    effectiveTotals[o.id] = eff;
    effectivePerGuest[o.id] =
      o.totals.headcount > 0 ? roundCents(eff / o.totals.headcount) : null;
  }

  const cheapestOfferIds = lowestTotalIds(effectiveTotals);
  const min = offers.length ? Math.min(...Object.values(effectiveTotals)) : 0;
  const differenceToCheapest: Record<Id, Cents> = {};
  for (const o of offers) differenceToCheapest[o.id] = effectiveTotals[o.id] - min;

  return {
    rows,
    uncoveredCategoryIds,
    totals,
    perGuest,
    externalAddOnTotals,
    effectiveTotals,
    effectivePerGuest,
    cheapestOfferIds,
    differenceToCheapest,
  };
}
