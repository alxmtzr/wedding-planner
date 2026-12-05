import type { Circle, Id, Meal, Rsvp, Side } from "./types";

export interface GuestLike {
  ageGroupId: Id;
  rsvp: Rsvp;
  meal: Meal;
  glutenFree: boolean;
  allergies: string;
  side: Side;
  circle: Circle;
  invitationSent: boolean;
}

export interface GuestSummary {
  total: number;
  /** Confirmed plus pending (everyone who is not declined). */
  expected: number;
  rsvp: Record<Rsvp, number>;
  /** Expected guests per age group. */
  byAgeGroup: Record<Id, number>;
  /** Meal preferences of expected guests. */
  meals: Record<Meal, number>;
  glutenFree: number;
  withAllergies: number;
  bySide: Record<Side, number>;
  byCircle: Record<Circle, number>;
  invitationsSent: number;
}

/** Aggregates the guest list for the summary bar and the dashboard. */
export function summarizeGuests(guests: readonly GuestLike[]): GuestSummary {
  const s: GuestSummary = {
    total: guests.length,
    expected: 0,
    rsvp: { yes: 0, no: 0, pending: 0 },
    byAgeGroup: {},
    meals: { unknown: 0, regular: 0, vegetarian: 0, vegan: 0 },
    glutenFree: 0,
    withAllergies: 0,
    bySide: { bride: 0, groom: 0, both: 0 },
    byCircle: { family: 0, friends: 0, colleagues: 0, other: 0 },
    invitationsSent: 0,
  };
  for (const g of guests) {
    s.rsvp[g.rsvp] += 1;
    s.bySide[g.side] += 1;
    s.byCircle[g.circle] += 1;
    if (g.invitationSent) s.invitationsSent += 1;
    if (g.rsvp === "no") continue;
    s.expected += 1;
    s.byAgeGroup[g.ageGroupId] = (s.byAgeGroup[g.ageGroupId] ?? 0) + 1;
    s.meals[g.meal] += 1;
    if (g.glutenFree) s.glutenFree += 1;
    if (g.allergies.trim()) s.withAllergies += 1;
  }
  return s;
}

export interface GuestFilter {
  search?: string;
  rsvp?: Rsvp | null;
  ageGroupId?: Id | null;
  meal?: Meal | null;
  side?: Side | null;
}

/** Filters guests by free-text search (name, household, notes) and attributes. */
export function filterGuests<
  T extends GuestLike & { firstName: string; lastName: string; householdName?: string | null; notes?: string },
>(guests: readonly T[], filter: GuestFilter): T[] {
  const q = filter.search?.trim().toLowerCase() ?? "";
  return guests.filter((g) => {
    if (filter.rsvp && g.rsvp !== filter.rsvp) return false;
    if (filter.ageGroupId && g.ageGroupId !== filter.ageGroupId) return false;
    if (filter.meal && g.meal !== filter.meal) return false;
    if (filter.side && g.side !== filter.side) return false;
    if (!q) return true;
    return [g.firstName, g.lastName, g.householdName ?? "", g.notes ?? ""]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}
