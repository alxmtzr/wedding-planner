import { roundCents } from "./money";
import type { AgeGroup, Cents, Headcount, HeadcountMode, Id, Rsvp } from "./types";

export type PerPersonPricingMode = "all" | "adults_only" | "half_kids" | "custom";

export interface HeadcountInput {
  mode: HeadcountMode;
  ageGroups: readonly AgeGroup[];
  guests: readonly { ageGroupId: Id; rsvp: Rsvp }[];
  /** Per-offer override, e.g. a minimum order of 100 adults. Replaces the value per group. */
  offerOverride?: Partial<Record<Id, number>> | null;
}

/**
 * Resolves how many guests of each age group are used for per-person pricing,
 * always derived directly from the guest list:
 * - "guest_list": confirmed ("yes") + pending ("pending") guests; declined ("no") excluded.
 * - "confirmed_only": strictly confirmed ("yes") guests.
 */
export function resolveHeadcount({
  mode,
  ageGroups,
  guests,
  offerOverride,
}: HeadcountInput): Headcount {
  const result: Headcount = {};
  for (const group of ageGroups) {
    result[group.id] = 0;
  }
  for (const guest of guests) {
    if (guest.rsvp === "no") continue;
    if (mode === "confirmed_only" && guest.rsvp !== "yes") continue;
    if (guest.ageGroupId in result) result[guest.ageGroupId] += 1;
  }
  if (offerOverride) {
    for (const [groupId, count] of Object.entries(offerOverride)) {
      if (groupId in result && typeof count === "number" && count >= 0) {
        result[groupId] = count;
      }
    }
  }
  return result;
}

/** Total number of people across all age groups. */
export function totalHeadcount(headcount: Headcount): number {
  return Object.values(headcount).reduce((acc, n) => acc + n, 0);
}

/** Number of adult guests (excluding babies and children) in the given headcount. */
export function adultHeadcount(
  ageGroups: readonly Pick<AgeGroup, "id" | "name">[],
  headcount: Headcount,
): number {
  return ageGroups.reduce((acc, ag, idx) => {
    if (classifyAgeGroup(ag, idx, ageGroups.length) !== "adult") return acc;
    return acc + (headcount[ag.id] ?? 0);
  }, 0);
}

/** Resolves a flat or per-guest contribution/gift estimate against live guest headcount. */
export function resolveContributionCents(
  contribution: {
    kind?: "flat" | "per_guest";
    amountCents: Cents;
    adultsOnly?: boolean;
  },
  ageGroups: readonly Pick<AgeGroup, "id" | "name">[],
  headcount: Headcount,
): { totalCents: Cents; guestCount: number | null } {
  const unitCents = Math.max(0, Math.round(contribution.amountCents));
  if (contribution.kind === "per_guest") {
    const guestCount =
      contribution.adultsOnly !== false
        ? adultHeadcount(ageGroups, headcount)
        : totalHeadcount(headcount);
    return { totalCents: unitCents * guestCount, guestCount };
  }
  return { totalCents: unitCents, guestCount: null };
}

/** Classifies an age group by name into baby, child, or adult for per-person presets. */
export function classifyAgeGroup(
  ag: Pick<AgeGroup, "name">,
  index: number,
  totalGroups: number,
): "baby" | "child" | "adult" {
  const lower = ag.name.toLowerCase();
  if (/baby|säugling|infant|kleinkind|toddler/.test(lower)) return "baby";
  if (/kind|child|kid|teen|jugend/.test(lower)) return "child";
  if (/erwachsen|adult|vollzahler|gast|guest|dienstleister|vendor|senior/.test(lower)) {
    return "adult";
  }
  if (index === 0 && totalGroups >= 3) return "baby";
  return "adult";
}

/** Builds deterministic per-age-group cent prices for standard per-person presets. */
export function buildPresetGroupPrices(
  mode: "adults_only" | "half_kids",
  unitPriceCents: Cents,
  ageGroups: readonly Pick<AgeGroup, "id" | "name">[],
): Record<Id, Cents> {
  const map: Record<Id, Cents> = {};
  ageGroups.forEach((ag, idx) => {
    const kind = classifyAgeGroup(ag, idx, ageGroups.length);
    if (kind === "baby") {
      map[ag.id] = 0;
    } else if (kind === "child") {
      map[ag.id] = mode === "adults_only" ? 0 : roundCents(unitPriceCents / 2);
    } else {
      map[ag.id] = unitPriceCents;
    }
  });
  return map;
}

/** Infers which pricing mode best represents an existing cost item's groupPrices. */
export function detectPerPersonPricingMode(
  amountCents: Cents,
  groupPrices: Record<Id, Cents> | null,
  ageGroups: readonly Pick<AgeGroup, "id" | "name">[],
): PerPersonPricingMode {
  if (!groupPrices || ageGroups.length === 0) return "all";

  const hasNonAdult = ageGroups.some(
    (ag, idx) => classifyAgeGroup(ag, idx, ageGroups.length) !== "adult",
  );
  if (hasNonAdult) {
    const adultsOnly = buildPresetGroupPrices("adults_only", amountCents, ageGroups);
    if (ageGroups.every((ag) => (groupPrices[ag.id] ?? amountCents) === adultsOnly[ag.id])) {
      return "adults_only";
    }
    const halfKids = buildPresetGroupPrices("half_kids", amountCents, ageGroups);
    if (ageGroups.every((ag) => (groupPrices[ag.id] ?? amountCents) === halfKids[ag.id])) {
      return "half_kids";
    }
  }
  return "custom";
}
