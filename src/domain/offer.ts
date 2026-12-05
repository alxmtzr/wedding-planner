import { totalHeadcount } from "./headcount";
import { roundCents, sumCents } from "./money";
import { BASE_ITEM_TYPES, type Cents, type CostItem, type Headcount, type Id } from "./types";

export interface ItemResult {
  itemId: Id;
  categoryId: Id;
  label: string;
  /** Amount after applying the item rules. Discounts are negative; 0 means included at no extra cost. */
  amountCents: Cents;
  /** False if the item is optional and switched off. */
  counted: boolean;
}

export interface OfferTotals {
  totalCents: Cents;
  /** Total divided by the number of guests, or null when no guests are counted. */
  perGuestCents: Cents | null;
  headcount: number;
  byCategory: Record<Id, Cents>;
  /** Counted item labels grouped by category (e.g. "Sound system", "Photo corner"). */
  labelsByCategory: Record<Id, string[]>;
  items: ItemResult[];
  /** True if the offer has a capacity and the headcount exceeds it. */
  overCapacity: boolean;
}

/** Whether an item counts towards totals. */
export function isCounted(item: Pick<CostItem, "isOptional" | "isEnabled">): boolean {
  return !item.isOptional || item.isEnabled;
}

/** Computes the value of an item that does not depend on other items. */
export function computeBaseItem(item: CostItem, headcount: Headcount): Cents {
  switch (item.type) {
    case "flat":
      return item.amountCents;
    case "per_person": {
      let total = 0;
      for (const [groupId, count] of Object.entries(headcount)) {
        const price = item.groupPrices?.[groupId] ?? item.amountCents;
        total += price * count;
      }
      return roundCents(total);
    }
    case "per_hour":
    case "per_unit":
      return roundCents(item.amountCents * item.quantity);
    default:
      throw new Error(`Not a base item type: ${item.type}`);
  }
}

/** Sums the base items that form the base of a percentage item. */
function percentageBase(
  item: CostItem,
  baseResults: readonly { item: CostItem; amount: Cents }[],
): Cents {
  const filter = new Set(item.percentBaseCategoryIds);
  return sumCents(
    baseResults
      .filter((r) => filter.size === 0 || filter.has(r.item.categoryId))
      .map((r) => r.amount),
  );
}

/**
 * Computes all items of an offer.
 * 1. Base items (flat, per person, per hour, per unit).
 * 2. Percentage surcharges on the counted base items (optionally limited to categories).
 * 3. Discounts: fixed amount, or a percentage of the same base as surcharges.
 */
export function computeOffer(
  items: readonly CostItem[],
  headcount: Headcount,
  capacity: number | null = null,
): OfferTotals {
  const baseResults: { item: CostItem; amount: Cents }[] = [];
  const results = new Map<Id, ItemResult>();

  for (const item of items) {
    if (!BASE_ITEM_TYPES.includes(item.type)) continue;
    const amount = computeBaseItem(item, headcount);
    const counted = isCounted(item);
    if (counted) baseResults.push({ item, amount });
    results.set(item.id, {
      itemId: item.id,
      categoryId: item.categoryId,
      label: item.label,
      amountCents: amount,
      counted,
    });
  }

  for (const item of items) {
    if (item.type === "percentage") {
      const amount = roundCents((percentageBase(item, baseResults) * item.percent) / 100);
      results.set(item.id, {
        itemId: item.id,
        categoryId: item.categoryId,
        label: item.label,
        amountCents: amount,
        counted: isCounted(item),
      });
    } else if (item.type === "discount") {
      const reduction =
        item.percent > 0
          ? roundCents((percentageBase(item, baseResults) * item.percent) / 100)
          : Math.abs(item.amountCents);
      results.set(item.id, {
        itemId: item.id,
        categoryId: item.categoryId,
        label: item.label,
        amountCents: reduction === 0 ? 0 : -reduction,
        counted: isCounted(item),
      });
    }
  }

  // Keep the original item order.
  const ordered = items.map((i) => results.get(i.id)!);
  const byCategory: Record<Id, Cents> = {};
  const labelsByCategory: Record<Id, string[]> = {};
  let total = 0;
  for (const r of ordered) {
    if (!r.counted) continue;
    total += r.amountCents;
    byCategory[r.categoryId] = (byCategory[r.categoryId] ?? 0) + r.amountCents;
    (labelsByCategory[r.categoryId] ??= []).push(r.label);
  }

  const people = totalHeadcount(headcount);
  return {
    totalCents: total,
    perGuestCents: people > 0 ? roundCents(total / people) : null,
    headcount: people,
    byCategory,
    labelsByCategory,
    items: ordered,
    overCapacity: capacity !== null && capacity > 0 && people > capacity,
  };
}
