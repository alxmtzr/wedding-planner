import type { AgeGroup, Headcount, HeadcountMode, Id, Rsvp } from "./types";

export interface HeadcountInput {
  mode: HeadcountMode;
  ageGroups: readonly AgeGroup[];
  guests: readonly { ageGroupId: Id; rsvp: Rsvp }[];
  /** Per-offer override, e.g. a minimum order of 100 adults. Replaces the value per group. */
  offerOverride?: Partial<Record<Id, number>> | null;
}

/**
 * Resolves how many guests of each age group are used for per-person pricing.
 * In guest list mode, confirmed and pending guests count; declined guests do not.
 */
export function resolveHeadcount({
  mode,
  ageGroups,
  guests,
  offerOverride,
}: HeadcountInput): Headcount {
  const result: Headcount = {};
  for (const group of ageGroups) {
    result[group.id] = mode === "planned" ? Math.max(0, group.plannedCount) : 0;
  }
  if (mode === "guest_list") {
    for (const guest of guests) {
      if (guest.rsvp === "no") continue;
      if (guest.ageGroupId in result) result[guest.ageGroupId] += 1;
    }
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
