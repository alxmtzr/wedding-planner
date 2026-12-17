import { sumCents } from "./money";
import type { Cents, Id, IsoDate, OfferStatus } from "./types";

export interface BudgetCategory {
  id: Id;
  budgetCents: Cents | null;
}

export interface BudgetOffer {
  id: Id;
  /** The category the offer belongs to (e.g. "Location"). */
  categoryId: Id;
  status: OfferStatus;
  isSelected: boolean;
  /** Optional list of venue offer IDs this external offer is scoped to (empty = general). */
  venueOfferIds?: readonly Id[];
  /** Totals per item category, from computeOffer(). */
  byCategory: Record<Id, Cents>;
}

export interface BudgetPayment {
  offerId: Id;
  amountCents: Cents;
  paidAt: IsoDate | null;
}

export interface BudgetContribution {
  amountCents: Cents;
  receivedAt: IsoDate | null;
}

export interface BudgetPaidItem {
  offerId: Id;
  categoryId: Id;
  amountCents: Cents;
}

export type BudgetState = "ok" | "warning" | "over" | "none";

export interface CategoryBudget {
  categoryId: Id;
  plannedCents: Cents;
  bookedCents: Cents;
  paidCents: Cents;
  budgetCents: Cents | null;
  state: BudgetState;
}

export interface Overlap {
  /** Item category that receives costs from more than one active offer. */
  categoryId: Id;
  offerIds: Id[];
}

export interface BudgetSummary {
  totalBudgetCents: Cents | null;
  /** Gross planned costs across active/booked offers. */
  plannedCents: Cents;
  /** Total flat financial contributions (gifts, family support) subtracted from gross costs. */
  contributionsCents: Cents;
  /** Portion of contributions already received. */
  contributionsReceivedCents: Cents;
  /** Net planned costs after subtracting contributions (`plannedCents - contributionsCents`). */
  netPlannedCents: Cents;
  bookedCents: Cents;
  paidCents: Cents;
  /**
   * Sum of still-unpaid obligations across all booked offers (computed per offer so
   * an overpayment on Vendor A never hides an unpaid invoice on Vendor B).
   */
  openCents: Cents;
  /** Total budget minus net planned costs, or null without a total budget. */
  remainingCents: Cents | null;
  state: BudgetState;
  categories: CategoryBudget[];
  overlaps: Overlap[];
}

/** Share of the budget at which a warning is shown. */
export const WARNING_THRESHOLD = 0.9;

export function budgetState(amount: Cents, budget: Cents | null): BudgetState {
  if (budget === null || budget <= 0) return "none";
  if (amount > budget) return "over";
  if (amount >= budget * WARNING_THRESHOLD) return "warning";
  return "ok";
}

/** An offer is active (counts as planned) when it is selected or booked. */
export function isActiveOffer(o: Pick<BudgetOffer, "status" | "isSelected">): boolean {
  return o.status !== "rejected" && (o.isSelected || o.status === "booked");
}

/**
 * Aggregates planned, booked, paid and per-vendor open amounts.
 * Planned and booked amounts are grouped by item category; payments by the offer's category.
 */
export function computeBudget(
  totalBudgetCents: Cents | null,
  categories: readonly BudgetCategory[],
  offers: readonly BudgetOffer[],
  payments: readonly BudgetPayment[],
  contributions: readonly BudgetContribution[] = [],
  paidItems: readonly BudgetPaidItem[] = [],
): BudgetSummary {
  const planned: Record<Id, Cents> = {};
  const booked: Record<Id, Cents> = {};
  const paid: Record<Id, Cents> = {};
  const contributors: Record<Id, Id[]> = {};
  const offerById = new Map(offers.map((o) => [o.id, o]));

  const offerBookedTotal: Record<Id, Cents> = {};
  const offerPaidTotal: Record<Id, Cents> = {};

  const activeOfferIds = new Set(
    offers.filter((o) => isActiveOffer(o)).map((o) => o.id),
  );

  for (const offer of offers) {
    if (!isActiveOffer(offer)) continue;
    // If an unbooked offer is scoped to specific venue(s), count it in planned budget
    // only when at least one of its linked venues is currently active in the budget.
    if (
      offer.status !== "booked" &&
      offer.venueOfferIds &&
      offer.venueOfferIds.length > 0 &&
      !offer.venueOfferIds.some((vid) => activeOfferIds.has(vid))
    ) {
      continue;
    }
    let thisOfferSum = 0;
    for (const [categoryId, amount] of Object.entries(offer.byCategory)) {
      planned[categoryId] = (planned[categoryId] ?? 0) + amount;
      thisOfferSum += amount;
      if (amount !== 0) {
        (contributors[categoryId] ??= []).push(offer.id);
      }
      if (offer.status === "booked") {
        booked[categoryId] = (booked[categoryId] ?? 0) + amount;
      }
    }
    if (offer.status === "booked") {
      offerBookedTotal[offer.id] = thisOfferSum;
    }
  }

  for (const payment of payments) {
    const offer = offerById.get(payment.offerId);
    if (!offer || !payment.paidAt) continue;
    paid[offer.categoryId] = (paid[offer.categoryId] ?? 0) + payment.amountCents;
    offerPaidTotal[offer.id] = (offerPaidTotal[offer.id] ?? 0) + payment.amountCents;
  }

  for (const ip of paidItems) {
    if (ip.amountCents <= 0) continue;
    paid[ip.categoryId] = (paid[ip.categoryId] ?? 0) + ip.amountCents;
    offerPaidTotal[ip.offerId] = (offerPaidTotal[ip.offerId] ?? 0) + ip.amountCents;
  }

  let openCents = 0;
  for (const offer of offers) {
    if (offer.status !== "booked") continue;
    const quoted = offerBookedTotal[offer.id] ?? 0;
    const paidForOffer = offerPaidTotal[offer.id] ?? 0;
    openCents += Math.max(0, quoted - paidForOffer);
  }

  const known = new Set(categories.map((c) => c.id));
  const extra = [...new Set([...Object.keys(planned), ...Object.keys(paid)])].filter(
    (id) => !known.has(id),
  );
  const rows: CategoryBudget[] = [
    ...categories,
    ...extra.map((id) => ({ id, budgetCents: null })),
  ].map((c) => ({
    categoryId: c.id,
    plannedCents: planned[c.id] ?? 0,
    bookedCents: booked[c.id] ?? 0,
    paidCents: paid[c.id] ?? 0,
    budgetCents: c.budgetCents,
    state: budgetState(planned[c.id] ?? 0, c.budgetCents),
  }));

  const plannedCents = sumCents(Object.values(planned));
  const bookedCents = sumCents(Object.values(booked));
  const paidCents = sumCents(Object.values(paid));
  const contributionsCents = sumCents(
    contributions.map((c) => Math.max(0, c.amountCents)),
  );
  const contributionsReceivedCents = sumCents(
    contributions.filter((c) => Boolean(c.receivedAt)).map((c) => Math.max(0, c.amountCents)),
  );
  const netPlannedCents = plannedCents - contributionsCents;
  const overlaps = Object.entries(contributors)
    .filter(([, ids]) => ids.length > 1)
    .map(([categoryId, offerIds]) => ({ categoryId, offerIds }));

  return {
    totalBudgetCents,
    plannedCents,
    contributionsCents,
    contributionsReceivedCents,
    netPlannedCents,
    bookedCents,
    paidCents,
    openCents,
    remainingCents: totalBudgetCents === null ? null : totalBudgetCents - netPlannedCents,
    state: budgetState(netPlannedCents, totalBudgetCents),
    categories: rows,
    overlaps,
  };
}
