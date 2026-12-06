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
  /** Expected (non-declined) guests grouped by side (bride / groom / both). */
  expectedBySide: Record<Side, number>;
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
    expectedBySide: { bride: 0, groom: 0, both: 0 },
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
    s.expectedBySide[g.side] += 1;
    s.byAgeGroup[g.ageGroupId] = (s.byAgeGroup[g.ageGroupId] ?? 0) + 1;
    s.meals[g.meal] += 1;
    if (g.glutenFree) s.glutenFree += 1;
    if (g.allergies.trim()) s.withAllergies += 1;
  }
  return s;
}

export const UNGROUPED_FILTER = "__ungrouped__";

export interface GuestFilter {
  search?: string;
  rsvp?: Rsvp | null;
  ageGroupId?: Id | null;
  meal?: Meal | null;
  side?: Side | null;
  groupName?: string | null;
}

/** Filters guests by free-text search (name, group, household, notes) and attributes. */
export function filterGuests<
  T extends GuestLike & {
    firstName: string;
    lastName: string;
    groupName?: string;
    householdName?: string | null;
    notes?: string;
  },
>(guests: readonly T[], filter: GuestFilter): T[] {
  const q = filter.search?.trim().toLowerCase() ?? "";
  return guests.filter((g) => {
    if (filter.rsvp && g.rsvp !== filter.rsvp) return false;
    if (filter.ageGroupId && g.ageGroupId !== filter.ageGroupId) return false;
    if (filter.meal && g.meal !== filter.meal) return false;
    if (filter.side && g.side !== filter.side) return false;
    if (filter.groupName) {
      const current = (g.groupName ?? "").trim();
      if (filter.groupName === UNGROUPED_FILTER) {
        if (current !== "") return false;
      } else if (current !== filter.groupName) {
        return false;
      }
    }
    if (!q) return true;
    return [g.firstName, g.lastName, g.groupName ?? "", g.householdName ?? "", g.notes ?? ""]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

export interface GuestGroupBucket<T> {
  /** Trimmed group name, or "" for ungrouped guests. */
  groupName: string;
  guests: T[];
  expected: number;
  rsvp: Record<Rsvp, number>;
}

export interface GroupGuestsOptions {
  /** Explicit group ordering (e.g. from preconfigured `guest_groups.sort_order`). */
  groupOrder?: readonly string[];
  /** Optional empty group names to include (e.g. as drop zones while dragging). */
  extraGroups?: readonly string[];
}

/**
 * Partitions guests into custom groups (respecting `groupOrder` first, then alphabetical),
 * preserving each guest's relative order within its group and placing ungrouped guests (`""`) last.
 */
export function groupGuests<T extends { groupName?: string; rsvp: Rsvp }>(
  guests: readonly T[],
  options?: GroupGuestsOptions,
): GuestGroupBucket<T>[] {
  const map = new Map<string, T[]>();
  for (const g of guests) {
    const key = (g.groupName ?? "").trim();
    const list = map.get(key);
    if (list) list.push(g);
    else map.set(key, [g]);
  }

  if (options?.extraGroups) {
    for (const raw of options.extraGroups) {
      const key = raw.trim();
      if (!map.has(key)) map.set(key, []);
    }
  }

  const orderIndex = new Map<string, number>();
  options?.groupOrder?.forEach((name, idx) => {
    const trimmed = name.trim();
    if (trimmed && !orderIndex.has(trimmed)) orderIndex.set(trimmed, idx);
  });

  const keys = [...map.keys()].sort((a, b) => {
    if (a === "") return 1;
    if (b === "") return -1;
    const ia = orderIndex.get(a);
    const ib = orderIndex.get(b);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return a.localeCompare(b, "de");
  });

  return keys.map((groupName) => {
    const bucketGuests = map.get(groupName)!;
    const rsvp: Record<Rsvp, number> = { yes: 0, no: 0, pending: 0 };
    for (const g of bucketGuests) rsvp[g.rsvp] += 1;
    return {
      groupName,
      guests: bucketGuests,
      expected: rsvp.yes + rsvp.pending,
      rsvp,
    };
  });
}
