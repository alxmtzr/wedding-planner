import "server-only";
import { computeBudget, type BudgetSummary } from "@/domain/budget";
import { daysBetween, todayIso } from "@/domain/dates";
import { summarizeGuests, type GuestSummary } from "@/domain/guests";
import { resolveHeadcount, totalHeadcount } from "@/domain/headcount";
import { computeOffer, type OfferTotals } from "@/domain/offer";
import { upcomingPayments, upcomingTasks } from "@/domain/schedule";
import type { Headcount } from "@/domain/types";
import {
  buildVenuePackage,
  findVenueCategoryId,
  type VenuePackageSummary,
} from "@/domain/venue-package";
import { listAuditFeed, type AuditFeedItem } from "../audit";
import { listUsers } from "../auth";
import type { Db } from "../db/client";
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
  budget: BudgetSummary;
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
  );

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
    budget,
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
        guestGroups: listGuestGroups(db, p.id),
        households: listHouseholds(db, p.id),
        guests: listGuests(db, p.id),
        tasks: listTasks(db, p.id),
      };
    }),
  };
}
