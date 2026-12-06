import { roundCents } from "./money";
import type { OfferTotals } from "./offer";
import type { Cents, CostItem, Id, OfferStatus } from "./types";

export interface LinkedExternalOfferInput {
  id: Id;
  categoryId: Id;
  vendorName: string;
  status: OfferStatus;
  isSelected: boolean;
  totals: OfferTotals;
}

export interface VenuePackageSummary {
  venueOfferId: Id;
  /** Billed directly by the venue vendor (!item.isExternal). */
  venueDirectCents: Cents;
  /** Inline external items added directly inside the venue (item.isExternal === true). */
  inlineExternalCents: Cents;
  /** Standalone external offers assigned to this venue via venueOfferIds. */
  linkedOffersCents: Cents;
  /** Total external add-ons (inlineExternalCents + linkedOffersCents). */
  externalTotalCents: Cents;
  /** Complete scenario price for celebrating at this venue (venueDirect + externalTotal). */
  packageTotalCents: Cents;
  /** Per-guest price of the complete venue package. */
  packagePerGuestCents: Cents | null;
  /** Unified OfferTotals combining venue items + linked external offers for Side-by-Side comparison. */
  mergedTotals: OfferTotals;
}

export interface CategoryVenueContribution {
  venueOfferId: Id;
  venueName: string;
  status: OfferStatus;
  isSelected: boolean;
  totalCents: Cents;
  items: {
    id: Id;
    label: string;
    amountCents: Cents;
    isExternal: boolean;
    vendorOrigin: string;
  }[];
}

/** Finds the primary Location/Venue category ID in a project. */
export function findVenueCategoryId(
  categories: readonly { id: Id; name: string; icon: string }[],
): Id | null {
  const byIconOrName = categories.find(
    (c) =>
      c.icon === "building-2" ||
      /^(location|locations|venue|venues|hochzeitslocation)$/i.test(c.name.trim()),
  );
  return byIconOrName?.id ?? null;
}

/**
 * Builds the complete financial package for a Location offer, combining:
 * 1. Direct venue items
 * 2. Inline external add-on items entered inside the venue
 * 3. Standalone external category offers assigned to this venue (`venueOfferIds`)
 */
export function buildVenuePackage(
  venueOfferId: Id,
  venueItems: readonly CostItem[],
  venueTotals: OfferTotals,
  linkedExternalOffers: readonly LinkedExternalOfferInput[],
  externalPrefix = "Extern",
): VenuePackageSummary {
  const itemMetaById = new Map(venueItems.map((i) => [i.id, i]));
  let venueDirectCents = 0;
  let inlineExternalCents = 0;

  const byCategory: Record<Id, Cents> = { ...venueTotals.byCategory };
  const labelsByCategory: Record<Id, string[]> = {};

  for (const r of venueTotals.items) {
    if (!r.counted) continue;
    const src = itemMetaById.get(r.itemId);
    const isExt = Boolean(src?.isExternal);
    if (isExt) {
      inlineExternalCents += r.amountCents;
    } else {
      venueDirectCents += r.amountCents;
    }
    const displayLabel = isExt
      ? src?.vendorOrigin
        ? `${externalPrefix} (${src.vendorOrigin}): ${r.label}`
        : `${externalPrefix}: ${r.label}`
      : r.label;
    (labelsByCategory[r.categoryId] ??= []).push(displayLabel);
  }

  let linkedOffersCents = 0;
  for (const ext of linkedExternalOffers) {
    if (ext.status === "rejected" || (!ext.isSelected && ext.status !== "booked")) {
      continue;
    }
    linkedOffersCents += ext.totals.totalCents;
    for (const [catId, cents] of Object.entries(ext.totals.byCategory)) {
      byCategory[catId] = (byCategory[catId] ?? 0) + cents;
    }
    for (const [catId, labels] of Object.entries(ext.totals.labelsByCategory)) {
      const target = (labelsByCategory[catId] ??= []);
      if (labels.length > 0) {
        for (const l of labels) {
          target.push(`${externalPrefix} (${ext.vendorName}): ${l}`);
        }
      } else {
        target.push(`${externalPrefix}: ${ext.vendorName}`);
      }
    }
  }

  const externalTotalCents = inlineExternalCents + linkedOffersCents;
  const packageTotalCents = venueTotals.totalCents + linkedOffersCents;
  const people = venueTotals.headcount;

  const mergedTotals: OfferTotals = {
    totalCents: packageTotalCents,
    perGuestCents: people > 0 ? roundCents(packageTotalCents / people) : null,
    headcount: people,
    byCategory,
    labelsByCategory,
    items: venueTotals.items,
    overCapacity: venueTotals.overCapacity,
  };

  return {
    venueOfferId,
    venueDirectCents,
    inlineExternalCents,
    linkedOffersCents,
    externalTotalCents,
    packageTotalCents,
    packagePerGuestCents: mergedTotals.perGuestCents,
    mergedTotals,
  };
}

/**
 * Collects all counted cost items belonging to `categoryId` across all Venue offers
 * so category pages (e.g. Catering, Drinks, Decor) transparently display items entered under Venues.
 */
export function collectCategoryVenueItems(
  categoryId: Id,
  venueOffers: readonly {
    id: Id;
    vendorName: string;
    status: OfferStatus;
    isSelected: boolean;
    items: readonly CostItem[];
    totals: OfferTotals;
  }[],
): CategoryVenueContribution[] {
  const out: CategoryVenueContribution[] = [];
  for (const vo of venueOffers) {
    if (vo.status === "rejected") continue;
    const itemById = new Map(vo.items.map((i) => [i.id, i]));
    const matching = vo.totals.items.filter(
      (r) => r.counted && r.categoryId === categoryId,
    );
    if (matching.length === 0) continue;

    let sum = 0;
    const rows = matching.map((r) => {
      sum += r.amountCents;
      const src = itemById.get(r.itemId);
      return {
        id: r.itemId,
        label: r.label,
        amountCents: r.amountCents,
        isExternal: Boolean(src?.isExternal),
        vendorOrigin: src?.vendorOrigin ?? "",
      };
    });

    out.push({
      venueOfferId: vo.id,
      venueName: vo.vendorName,
      status: vo.status,
      isSelected: vo.isSelected,
      totalCents: sum,
      items: rows,
    });
  }
  return out;
}
