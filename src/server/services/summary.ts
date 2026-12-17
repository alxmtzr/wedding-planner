import "server-only";
import { computeBudget, isActiveOffer, type BudgetSummary } from "@/domain/budget";
import { daysBetween, todayIso } from "@/domain/dates";
import { summarizeGuests, type GuestSummary } from "@/domain/guests";
import {
  resolveContributionCents,
  resolveHeadcount,
  totalHeadcount,
} from "@/domain/headcount";
import { computeOffer, type OfferTotals } from "@/domain/offer";
import {
  buildExportFilenameBase,
  exportOfferToTxt,
  exportOfferToXlsx,
  type OfferExportInput,
} from "@/domain/offer-export";
import { upcomingPayments, upcomingTasks } from "@/domain/schedule";
import { computeSettlement, type SettlementSummary } from "@/domain/settlement";
import type { Headcount } from "@/domain/types";
import {
  buildVenuePackage,
  findVenueCategoryId,
  type VenuePackageSummary,
} from "@/domain/venue-package";
import { getDictionary, type Locale } from "@/i18n";
import { listAuditFeed, type AuditFeedItem } from "../audit";
import { listUsers } from "../auth";
import type { Db } from "../db/client";
import { listContributions } from "./contributions";
import { listGuestGroups, listGuests, listHouseholds } from "./guests";
import { listCostItemsForOffers, listOffersForProject, listPaymentsForOffers } from "./offers";
import { getProject, listAgeGroups, listCategories, listProjects } from "./projects";
import { listTasks } from "./tasks";

export interface ComputedOffer {
  offer: ReturnType<typeof listOffersForProject>[number];
  items: ReturnType<typeof listCostItemsForOffers>;
  payments: ReturnType<typeof listPaymentsForOffers>;
  headcount: Headcount;
  totals: OfferTotals;
}

export interface ProjectSnapshot {
  project: NonNullable<ReturnType<typeof getProject>>;
  ageGroups: ReturnType<typeof listAgeGroups>;
  categories: ReturnType<typeof listCategories>;
  venueCategoryId: string | null;
  venuePackages: Record<string, VenuePackageSummary>;
  projectHeadcount: Headcount;
  projectHeadcountTotal: number;
  offers: ComputedOffer[];
  contributions: ReturnType<typeof listContributions>;
  budget: BudgetSummary;
  settlement: SettlementSummary;
  guestSummary: GuestSummary;
  countdownDays: number | null;
  upcomingTasks: ReturnType<typeof upcomingTasks<ReturnType<typeof listTasks>[number]>>;
  upcomingPayments: (ReturnType<typeof listPaymentsForOffers>[number] & {
    overdue: boolean;
    vendorName: string;
    offerId: string;
  })[];
  openTaskCount: number;
  doneTaskCount: number;
  auditFeed: AuditFeedItem[];
}

/** Loads and computes all numbers needed for the project dashboard and cost views. */
export function getProjectSnapshot(
  db: Db,
  projectId: string,
  today = todayIso(),
): ProjectSnapshot | null {
  const project = getProject(db, projectId);
  if (!project) return null;

  const ageGroups = listAgeGroups(db, projectId);
  const categories = listCategories(db, projectId);
  const guests = listGuests(db, projectId);
  const rawOffers = listOffersForProject(db, projectId);
  const offerIds = rawOffers.map((o) => o.id);
  const allItems = listCostItemsForOffers(db, offerIds);
  const allPayments = listPaymentsForOffers(db, offerIds);
  const allContributions = listContributions(db, projectId);
  const allTasks = listTasks(db, projectId);

  const projectHeadcount = resolveHeadcount({
    mode: project.headcountMode,
    ageGroups,
    guests,
  });

  const computedOffers: ComputedOffer[] = rawOffers.map((offer) => {
    const items = allItems.filter((i) => i.offerId === offer.id);
    const payments = allPayments.filter((p) => p.offerId === offer.id);
    const hc = resolveHeadcount({
      mode: project.headcountMode,
      ageGroups,
      guests,
      offerOverride: offer.headcountOverride,
    });
    const totals = computeOffer(items, hc, offer.capacity);
    return { offer, items, payments, headcount: hc, totals };
  });

  const venueCategoryId = findVenueCategoryId(categories);
  const venuePackages: Record<string, VenuePackageSummary> = {};
  if (venueCategoryId) {
    for (const vo of computedOffers) {
      if (vo.offer.categoryId !== venueCategoryId) continue;
      const linked = computedOffers
        .filter(
          (eo) =>
            eo.offer.categoryId !== venueCategoryId &&
            eo.offer.venueOfferIds.includes(vo.offer.id),
        )
        .map((eo) => ({
          id: eo.offer.id,
          categoryId: eo.offer.categoryId,
          vendorName: eo.offer.vendorName,
          status: eo.offer.status,
          isSelected: eo.offer.isSelected,
          totals: eo.totals,
        }));
      venuePackages[vo.offer.id] = buildVenuePackage(
        vo.offer.id,
        vo.items,
        vo.totals,
        linked,
      );
    }
  }

  const activeOfferIds = new Set(
    computedOffers.filter((co) => isActiveOffer(co.offer)).map((co) => co.offer.id),
  );

  const paidCostItemEntries = computedOffers
    .filter((co) => activeOfferIds.has(co.offer.id))
    .flatMap((co) => {
      const amountById = new Map(co.totals.items.map((r) => [r.itemId, r]));
      return co.items
        .filter((item) => item.isPaid)
        .map((item) => {
          const res = amountById.get(item.id);
          const amountCents = res && res.counted ? res.amountCents : 0;
          return {
            offerId: co.offer.id,
            categoryId: item.categoryId,
            amountCents,
            paidBy: item.paidBy,
            paidAt: item.paidAt ?? item.updatedAt.slice(0, 10),
          };
        })
        .filter((x) => x.amountCents > 0);
    });

  const budget = computeBudget(
    project.totalBudgetCents,
    categories.map((c) => ({ id: c.id, budgetCents: c.budgetCents })),
    computedOffers.map((co) => ({
      id: co.offer.id,
      categoryId: co.offer.categoryId,
      status: co.offer.status,
      isSelected: co.offer.isSelected,
      venueOfferIds: co.offer.venueOfferIds,
      byCategory: co.totals.byCategory,
    })),
    allPayments.map((p) => ({
      offerId: p.offerId,
      amountCents: p.amountCents,
      paidAt: p.paidAt,
    })),
    allContributions.map((c) => {
      const resolved = resolveContributionCents(c, ageGroups, projectHeadcount);
      return {
        amountCents: resolved.totalCents,
        receivedAt: c.receivedAt,
      };
    }),
    paidCostItemEntries.map((ip) => ({
      offerId: ip.offerId,
      categoryId: ip.categoryId,
      amountCents: ip.amountCents,
    })),
  );

  const settlement = computeSettlement([
    ...allPayments.map((p) => ({
      amountCents: p.amountCents,
      paidBy: p.paidBy,
      paidAt: p.paidAt,
    })),
    ...paidCostItemEntries.map((ip) => ({
      amountCents: ip.amountCents,
      paidBy: ip.paidBy,
      paidAt: ip.paidAt,
    })),
  ]);

  const vendorByOfferId = new Map(rawOffers.map((o) => [o.id, o.vendorName]));
  const duePayments = upcomingPayments(allPayments, today, 45).map((p) => ({
    ...p,
    vendorName: vendorByOfferId.get(p.offerId) ?? "",
  }));

  return {
    project,
    ageGroups,
    categories,
    venueCategoryId,
    venuePackages,
    projectHeadcount,
    projectHeadcountTotal: totalHeadcount(projectHeadcount),
    offers: computedOffers,
    contributions: allContributions,
    budget,
    settlement,
    guestSummary: summarizeGuests(guests),
    countdownDays: project.weddingDate ? daysBetween(today, project.weddingDate) : null,
    upcomingTasks: upcomingTasks(allTasks, project.weddingDate, today).slice(0, 8),
    upcomingPayments: duePayments.slice(0, 8),
    openTaskCount: allTasks.filter((t) => !t.doneAt).length,
    doneTaskCount: allTasks.filter((t) => Boolean(t.doneAt)).length,
    auditFeed: listAuditFeed(db, projectId, 15),
  };
}

/** Exports all projects and non-sensitive user metadata as a portable JSON bundle. */
export function exportAllDataJson(db: Db) {
  const allProjects = listProjects(db, true);
  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    users: listUsers(db),
    projects: allProjects.map((p) => {
      const offers = listOffersForProject(db, p.id);
      const offerIds = offers.map((o) => o.id);
      return {
        project: p,
        ageGroups: listAgeGroups(db, p.id),
        categories: listCategories(db, p.id),
        offers,
        costItems: listCostItemsForOffers(db, offerIds),
        payments: listPaymentsForOffers(db, offerIds),
        contributions: listContributions(db, p.id),
        guestGroups: listGuestGroups(db, p.id),
        households: listHouseholds(db, p.id),
        guests: listGuests(db, p.id),
        tasks: listTasks(db, p.id),
      };
    }),
  };
}

/** Builds the OfferExportInput from an already-loaded ProjectSnapshot. */
export function buildOfferExportInputFromSnapshot(
  snap: ProjectSnapshot,
  offerId: string,
  locale: Locale = "de",
  today = todayIso(),
  includeDetails = false,
): OfferExportInput | null {
  const co = snap.offers.find((o) => o.offer.id === offerId);
  if (!co) return null;

  const t = getDictionary(locale);
  const isVenueOffer = snap.venueCategoryId === co.offer.categoryId;
  const pkg = isVenueOffer ? snap.venuePackages[co.offer.id] : undefined;
  const catNameById = new Map(snap.categories.map((c) => [c.id, c.name]));

  const linkedExternalOffers = isVenueOffer
    ? snap.offers
        .filter(
          (eo) =>
            eo.offer.categoryId !== snap.venueCategoryId &&
            eo.offer.venueOfferIds.includes(co.offer.id) &&
            eo.offer.status !== "rejected" &&
            (eo.offer.isSelected || eo.offer.status === "booked"),
        )
        .map((eo) => ({
          id: eo.offer.id,
          vendorName: eo.offer.vendorName,
          categoryId: eo.offer.categoryId,
          categoryName: catNameById.get(eo.offer.categoryId) ?? "",
          status: eo.offer.status,
          totalCents: eo.totals.totalCents,
        }))
    : [];

  const headcountSourceLabel = co.offer.headcountOverride
    ? t.costs.headcountSourceOverride
    : snap.project.headcountMode === "confirmed_only"
      ? t.costs.headcountSourceConfirmed
      : t.costs.headcountSourceGuestList;

  const coupleLabel = [snap.project.partner1, snap.project.partner2]
    .filter(Boolean)
    .join(" & ");

  return {
    locale,
    exportDate: today,
    projectName: snap.project.name,
    coupleLabel,
    weddingDate: snap.project.weddingDate,
    venueCity: snap.project.venueCity,
    vendorName: co.offer.vendorName,
    isVenueOffer,
    statusLabel: t.costs.statuses[co.offer.status],
    rating: co.offer.rating,
    capacity: co.offer.capacity,
    headcountSourceLabel,
    ageGroups: snap.ageGroups,
    headcount: co.headcount,
    categories: snap.categories.map((c) => ({ id: c.id, name: c.name })),
    items: co.items,
    totals: co.totals,
    packageTotals: pkg ? pkg.mergedTotals : co.totals,
    venueDirectCents: pkg ? pkg.venueDirectCents : co.totals.totalCents,
    externalTotalCents: pkg ? pkg.externalTotalCents : 0,
    linkedExternalOffers,
    payments: co.payments.map((p) => ({
      label: p.label,
      amountCents: p.amountCents,
      dueDate: p.dueDate,
      paidAt: p.paidAt,
    })),
    pros: co.offer.pros,
    cons: co.offer.cons,
    notes: co.offer.notes,
    includeDetails,
  };
}

/** Pre-renders both clean (cost-only) and detailed plain-text breakdowns for synchronous iOS clipboard copy. */
export function formatSnapshotOfferTxtVariants(
  snap: ProjectSnapshot,
  offerId: string,
  locale: Locale = "de",
  today = todayIso(),
): { clean: string; detailed: string } {
  const base = buildOfferExportInputFromSnapshot(snap, offerId, locale, today, false);
  if (!base) return { clean: "", detailed: "" };
  return {
    clean: exportOfferToTxt(base),
    detailed: exportOfferToTxt({ ...base, includeDetails: true }),
  };
}

/** Assembles a complete Venue/Offer export bundle for .xlsx and .txt downloads. */
export function buildOfferExportBundle(
  db: Db,
  projectId: string,
  offerId: string,
  locale: Locale = "de",
  today = todayIso(),
  includeDetails = false,
): { filenameBase: string; xlsx: Uint8Array; txt: string } | null {
  const snap = getProjectSnapshot(db, projectId, today);
  if (!snap) return null;
  const exportInput = buildOfferExportInputFromSnapshot(
    snap,
    offerId,
    locale,
    today,
    includeDetails,
  );
  if (!exportInput) return null;

  return {
    filenameBase: buildExportFilenameBase(exportInput.vendorName, today),
    xlsx: exportOfferToXlsx(exportInput),
    txt: exportOfferToTxt(exportInput),
  };
}
