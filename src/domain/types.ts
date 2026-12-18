/**
 * Core domain types shared by the pure business logic.
 * All monetary values are integer cents to avoid floating point errors.
 */

export type Id = string;
export type Cents = number;
/** ISO calendar date, e.g. "2027-06-12". */
export type IsoDate = string;

export type Rsvp = "yes" | "no" | "pending";
export type Meal = "unknown" | "regular" | "vegetarian" | "vegan";
export type Side = "bride" | "groom" | "both";
export type Circle = "family" | "friends" | "colleagues" | "other";
export type Payer = "bride" | "groom" | "shared";

/**
 * Guest-list headcount modes:
 * - "guest_list": all expected guests on the guest list (Confirmed + Pending; Declined excluded)
 * - "confirmed_only": strictly live confirmed guests (RSVP === "yes")
 */
export type HeadcountMode = "guest_list" | "confirmed_only";

export type OfferStatus = "requested" | "quoted" | "visited" | "booked" | "rejected";

export type CostItemType =
  | "flat"
  | "per_person"
  | "per_hour"
  | "per_unit"
  | "percentage"
  | "discount";

/** Item types whose value does not depend on other items. */
export const BASE_ITEM_TYPES: readonly CostItemType[] = ["flat", "per_person", "per_hour", "per_unit"];

export interface AgeGroup {
  id: Id;
  name: string;
  sortOrder: number;
  plannedCount: number;
}

/** Number of guests per age group id. */
export type Headcount = Record<Id, number>;

export interface CostItem {
  id: Id;
  categoryId: Id;
  label: string;
  type: CostItemType;
  /**
   * Meaning depends on the type:
   * flat = total, per_person = unit price, per_hour = hourly rate,
   * per_unit = unit price, discount = fixed reduction (positive number).
   */
  amountCents: Cents;
  /** Hours (per_hour) or units (per_unit). May be fractional. */
  quantity: number;
  /** Percent value for percentage items and percentage discounts, e.g. 10 = 10 %. */
  percent: number;
  /** Categories whose base items form the percentage base. Empty = all base items. */
  percentBaseCategoryIds: Id[];
  /** Optional per-age-group prices for per_person items (overrides the unit price). */
  groupPrices: Record<Id, Cents> | null;
  isOptional: boolean;
  /** Only relevant for optional items: whether the item counts towards the total. */
  isEnabled: boolean;
  /** True when entered inside a venue as an external add-on cost (e.g. external caterer/decor). */
  isExternal?: boolean;
  /** Optional external vendor or note label for external add-on items. */
  vendorOrigin?: string;
  /** Whether this individual cost item has been marked paid. */
  isPaid?: boolean;
  /** Who paid this item ("bride" | "groom" | "shared"). */
  paidBy?: Payer;
  /** ISO date when this item was marked paid. */
  paidAt?: IsoDate | null;
}
