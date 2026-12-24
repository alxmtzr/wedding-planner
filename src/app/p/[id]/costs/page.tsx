import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Building2, Columns2 } from "lucide-react";
import { MotionBar } from "@/components/motion-primitives";
import { Card, SectionHeader } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
import { adultHeadcount, resolveContributionCents } from "@/domain/headcount";
import { formatMoney } from "@/domain/money";
import { collectCategoryVenueItems } from "@/domain/venue-package";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import {
  formatSnapshotOfferTxtVariants,
  getProjectSnapshot,
} from "@/server/services/summary";
import {
  CategoryOffersClient,
  NewOfferSheet,
  type OfferSummaryItem,
} from "./[categoryId]/category-offers-client";
import { ContributionsClient } from "./contributions-client";
import { CostsCategoriesClient, type CategoryRowView } from "./costs-categories-client";
import { CostsTabsClient, type CostsTabKey } from "./costs-tabs-client";
import { NewCategorySheet } from "./new-category-sheet";
import {
  PaymentsClient,
  type PaymentHubRow,
  type UnpaidOfferBalanceView,
} from "./payments-client";

export const dynamic = "force-dynamic";

export default async function CostsOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const { tab } = await searchParams;
  const snap = getProjectSnapshot(getDb(), id);
  if (!snap) notFound();

  const { locale, t } = await getServerI18n();
  const catBudgetById = new Map(snap.budget.categories.map((c) => [c.categoryId, c]));
  const catNameById = new Map(snap.categories.map((c) => [c.id, c.name]));

  const overlapNames = snap.budget.overlaps
    .map((o) => catNameById.get(o.categoryId) ?? o.categoryId)
    .join(", ");

  const venueCatId = snap.venueCategoryId;
  const venueComputedOffers = venueCatId
    ? snap.offers.filter((o) => o.offer.categoryId === venueCatId)
    : [];

  // Discover all categories covered by ANY non-rejected venue package so each venue card can highlight gaps.
  const allVenueCoveredCatIds = new Set<string>();
  for (const vo of venueComputedOffers) {
    if (vo.offer.status === "rejected") continue;
    const pkg = snap.venuePackages[vo.offer.id];
    const byCat = pkg ? pkg.mergedTotals.byCategory : vo.totals.byCategory;
    for (const cid of Object.keys(byCat)) {
      if (cid !== venueCatId) allVenueCoveredCatIds.add(cid);
    }
  }

  const venueSummaryItems: OfferSummaryItem[] = venueComputedOffers.map((vo) => {
    const pkg = snap.venuePackages[vo.offer.id];
    const merged = pkg ? pkg.mergedTotals : vo.totals;
    const coveredIds = Object.keys(merged.byCategory);
    const coveredCategoryNames = snap.categories
      .filter((c) => c.id !== venueCatId && coveredIds.includes(c.id))
      .map((c) => c.name);
    const missingCategoryNames =
      venueComputedOffers.length >= 2 && vo.offer.status !== "rejected"
        ? snap.categories
            .filter(
              (c) =>
                c.id !== venueCatId &&
                allVenueCoveredCatIds.has(c.id) &&
                !coveredIds.includes(c.id),
            )
            .map((c) => c.name)
        : [];
    const linkedCount = snap.offers.filter(
      (eo) =>
        eo.offer.categoryId !== venueCatId &&
        eo.offer.venueOfferIds.includes(vo.offer.id) &&
        eo.offer.status !== "rejected",
    ).length;

    const txtVariants = formatSnapshotOfferTxtVariants(snap, vo.offer.id, locale);

    return {
      id: vo.offer.id,
      vendorName: vo.offer.vendorName,
      status: vo.offer.status,
      isSelected: vo.offer.isSelected,
      rating: vo.offer.rating,
      capacity: vo.offer.capacity,
      totalCents: pkg ? pkg.packageTotalCents : vo.totals.totalCents,
      venueDirectCents: pkg ? pkg.venueDirectCents : vo.totals.totalCents,
      externalTotalCents: pkg ? pkg.externalTotalCents : 0,
      perGuestCents: pkg ? pkg.packagePerGuestCents : vo.totals.perGuestCents,
      headcount: vo.totals.headcount,
      overCapacity: vo.totals.overCapacity,
      itemCount: vo.items.length + linkedCount,
      coveredCategoryNames,
      missingCategoryNames,
      exportTxt: txtVariants.clean,
      exportTxtDetailed: txtVariants.detailed,
    };
  });

  const venueInputsForCollection = venueComputedOffers.map((vo) => ({
    id: vo.offer.id,
    vendorName: vo.offer.vendorName,
    status: vo.offer.status,
    isSelected: vo.offer.isSelected,
    items: vo.items,
    totals: vo.totals,
  }));

  const rows: CategoryRowView[] = snap.categories
    .filter((cat) => cat.id !== venueCatId)
    .map((cat) => {
    const catOffers = snap.offers.filter((o) => o.offer.categoryId === cat.id);
    const activeOffer = catOffers.find((o) => isActiveOffer(o.offer));
    const venueContribs =
      cat.id !== venueCatId
        ? collectCategoryVenueItems(cat.id, venueInputsForCollection)
        : [];
    const activeVenueContrib = venueContribs.find((vc) =>
      isActiveOffer({ status: vc.status, isSelected: vc.isSelected }),
    );
    const cb = catBudgetById.get(cat.id);

    let subtitle = t.costs.noOffersYet;
    if (activeOffer && activeVenueContrib) {
      subtitle = `${activeOffer.offer.vendorName} + ${activeVenueContrib.venueName}`;
    } else if (activeOffer) {
      subtitle = `${activeOffer.offer.vendorName} · ${t.costs.statuses[activeOffer.offer.status]}`;
    } else if (activeVenueContrib) {
      subtitle = tr(t.costs.inVenueSubtitle, {
        venue: activeVenueContrib.venueName,
        amount: formatMoney(activeVenueContrib.totalCents, locale, false),
      });
    } else if (catOffers.length > 0) {
      subtitle = catOffers.map((o) => o.offer.vendorName).join(" · ");
    } else if (venueContribs.length === 1) {
      subtitle = tr(t.costs.inVenueSubtitle, {
        venue: venueContribs[0].venueName,
        amount: formatMoney(venueContribs[0].totalCents, locale, false),
      });
    } else if (venueContribs.length > 1) {
      subtitle = venueContribs.map((vc) => vc.venueName).join(" · ");
    }

    return {
      id: cat.id,
      name: cat.name,
      icon: cat.icon,
      offerCount: catOffers.length,
      venueCount: venueContribs.length,
      subtitle,
      plannedCents: cb?.plannedCents ?? 0,
      budgetCents: cat.budgetCents,
      state: cb?.state ?? "none",
    };
  });

  const hasContributions = snap.budget.contributionsCents > 0;
  const effectivePlanned = hasContributions
    ? snap.budget.netPlannedCents
    : snap.budget.plannedCents;
  const overallPct =
    snap.budget.totalBudgetCents && snap.budget.totalBudgetCents > 0
      ? Math.max(0, Math.min(100, Math.round((effectivePlanned / snap.budget.totalBudgetCents) * 100)))
      : null;

  const initialTab: CostsTabKey =
    tab === "contributions"
      ? "contributions"
      : tab === "payments"
        ? "payments"
        : "expenses";

  const brideLabel = snap.project.partner1.trim() || t.costs.payers.bride;
  const groomLabel = snap.project.partner2.trim() || t.costs.payers.groom;

  const paymentRows: PaymentHubRow[] = snap.offers.flatMap((co) => {
    const catName = catNameById.get(co.offer.categoryId) ?? "";
    const scheduled = co.payments.map((p) => ({
      id: p.id,
      source: "payment" as const,
      offerId: co.offer.id,
      vendorName: co.offer.vendorName,
      categoryName: catName,
      label: p.label,
      amountCents: p.amountCents,
      paidBy: p.paidBy,
      dueDate: p.dueDate,
      paidAt: p.paidAt,
    }));

    if (!isActiveOffer(co.offer)) return scheduled;

    const amountById = new Map(co.totals.items.map((r) => [r.itemId, r]));
    const itemRows = co.items
      .filter((item) => {
        const res = amountById.get(item.id);
        return res && res.counted && res.amountCents > 0;
      })
      .map((item) => ({
        id: item.id,
        source: "cost_item" as const,
        offerId: co.offer.id,
        vendorName: co.offer.vendorName,
        categoryName: catNameById.get(item.categoryId) ?? catName,
        label: item.label,
        amountCents: amountById.get(item.id)!.amountCents,
        paidBy: item.paidBy,
        dueDate: null,
        paidAt: item.isPaid ? (item.paidAt ?? item.updatedAt.slice(0, 10)) : null,
      }));

    return [...scheduled, ...itemRows];
  });

  const unpaidOffers: UnpaidOfferBalanceView[] = snap.offers
    .filter((co) => isActiveOffer(co.offer))
    .map((co) => {
      const offerPaidPayments = co.payments
        .filter((p) => Boolean(p.paidAt))
        .reduce((acc, p) => acc + p.amountCents, 0);
      const amountById = new Map(co.totals.items.map((r) => [r.itemId, r]));
      const offerPaidItems = co.items
        .filter((item) => item.isPaid)
        .reduce((acc, item) => {
          const res = amountById.get(item.id);
          return acc + (res && res.counted ? res.amountCents : 0);
        }, 0);
      const offerUnpaidItems = co.items
        .filter((item) => !item.isPaid)
        .reduce((acc, item) => {
          const res = amountById.get(item.id);
          return acc + (res && res.counted && res.amountCents > 0 ? res.amountCents : 0);
        }, 0);
      const scheduledUnpaidCents = co.payments
        .filter((p) => !p.paidAt)
        .reduce((acc, p) => acc + p.amountCents, 0);
      const remainingCents = Math.max(
        0,
        co.totals.totalCents -
          offerPaidPayments -
          offerPaidItems -
          offerUnpaidItems -
          scheduledUnpaidCents,
      );
      return {
        offerId: co.offer.id,
        vendorName: co.offer.vendorName,
        categoryName: catNameById.get(co.offer.categoryId) ?? "",
        isBooked: co.offer.status === "booked",
        totalCents: co.totals.totalCents,
        paidCents: offerPaidPayments + offerPaidItems,
        remainingCents,
      };
    })
    .filter((u) => u.remainingCents > 0);

  return (
    <div className="space-y-4 min-w-0">
      <SectionHeader title={t.costs.title} />

      {snap.budget.overlaps.length > 0 ? (
        <Card className="p-3.5 flex items-center gap-2.5 text-xs text-[var(--warn)] border-[var(--warn)]/30">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="break-words min-w-0">
            {tr(t.dashboard.overlapWarning, { categories: overlapNames })}
          </span>
        </Card>
      ) : null}

      <CostsTabsClient
        initialTab={initialTab}
        openCents={snap.budget.openCents}
        contributionsTotalCents={snap.budget.contributionsCents}
        locale={locale}
        t={t}
        expensesView={
          <div className="space-y-6 min-w-0">
            {/* Contextual Hero Budget Summary (only 3 core KPIs; hides Gebucht when 0 €) */}
            <Card className="p-4 sm:p-5 space-y-3.5">
              <div
                className={`grid gap-4 ${
                  snap.budget.bookedCents > 0
                    ? "grid-cols-2 sm:grid-cols-4"
                    : "grid-cols-3"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--muted)] truncate">
                    {t.dashboard.planned}
                  </p>
                  <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular mt-1 truncate">
                    {formatMoney(snap.budget.plannedCents, locale, false)}
                  </p>
                  {snap.budget.totalBudgetCents !== null ? (
                    <p className="text-[11px] text-[var(--muted)] tabular truncate">
                      {t.dashboard.budgetLimit}: {formatMoney(snap.budget.totalBudgetCents, locale, false)}
                    </p>
                  ) : null}
                </div>
                {snap.budget.bookedCents > 0 ? (
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[var(--muted)] truncate">
                      {t.dashboard.booked}
                    </p>
                    <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular mt-1 truncate">
                      {formatMoney(snap.budget.bookedCents, locale, false)}
                    </p>
                  </div>
                ) : null}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--muted)] truncate">
                    {t.dashboard.paid}
                  </p>
                  <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular text-[var(--ok)] mt-1 truncate">
                    {formatMoney(snap.budget.paidCents, locale, false)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--muted)] truncate">
                    {t.dashboard.open}
                  </p>
                  <p className="text-xl sm:text-2xl font-semibold tracking-tight tabular mt-1 truncate">
                    {formatMoney(snap.budget.openCents, locale, false)}
                  </p>
                </div>
              </div>

              {snap.budget.contributionsCents > 0 ? (
                <div className="pt-2 hairline-t flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--muted)]">
                    {t.dashboard.netPlanned}
                  </span>
                  <span className="tabular font-semibold text-[var(--ok)]">
                    {formatMoney(snap.budget.netPlannedCents, locale, false)}{" "}
                    <span className="font-normal text-[var(--muted)]">
                      ({formatMoney(snap.budget.plannedCents, locale, false)} −{" "}
                      {formatMoney(snap.budget.contributionsCents, locale, false)})
                    </span>
                  </span>
                </div>
              ) : null}

              {overallPct !== null ? (
                <div className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                  <MotionBar
                    pct={overallPct}
                    className={
                      snap.budget.state === "over"
                        ? "bg-[var(--danger)]"
                        : snap.budget.state === "warning"
                          ? "bg-[var(--warn)]"
                          : "bg-[var(--accent)]"
                    }
                  />
                </div>
              ) : null}
            </Card>

            {/* 1. Primary Location Snap-Carousel & Side-by-Side Comparison */}
            {venueCatId ? (
              <section className="space-y-3.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <Link
                    href={`/p/${id}/costs/${venueCatId}`}
                    className="text-base font-semibold tracking-tight inline-flex items-center gap-2 hover:opacity-75 transition-opacity"
                  >
                    <Building2 className="h-4 w-4 opacity-70 shrink-0" />
                    <span>{t.costs.tabLocations}</span>
                  </Link>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {venueSummaryItems.length >= 2 ? (
                      <Link
                        href={`/p/${id}/costs/compare?categoryId=${venueCatId}`}
                        className="pressable min-h-9 px-3.5 rounded-full btn-secondary-glass text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Columns2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{t.costs.compareLocations}</span>
                      </Link>
                    ) : null}
                    <NewOfferSheet
                      projectId={id}
                      categoryId={venueCatId}
                      isVenueCategory
                      t={t}
                    />
                  </div>
                </div>

                <CategoryOffersClient
                  projectId={id}
                  categoryId={venueCatId}
                  isVenueCategory
                  offers={venueSummaryItems}
                  hideCompareToolbar
                  carousel
                  locale={locale}
                  t={t}
                />
              </section>
            ) : null}

            {/* 2. All Cost Categories (including items contributed by Venues + venue-independent expenses) */}
            <section className="space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h2 className="text-base font-semibold tracking-tight">
                  {t.costs.tabCategories}
                </h2>
                <NewCategorySheet projectId={id} t={t} />
              </div>
              <CostsCategoriesClient
                projectId={id}
                initialCategories={rows}
                locale={locale}
                t={t}
              />
            </section>
          </div>
        }
        paymentsView={
          <PaymentsClient
            projectId={id}
            brideLabel={brideLabel}
            groomLabel={groomLabel}
            settlement={snap.settlement}
            openCents={snap.budget.openCents}
            payments={paymentRows}
            unpaidOffers={unpaidOffers}
            locale={locale}
            t={t}
          />
        }
        contributionsView={
          <ContributionsClient
            projectId={id}
            contributions={snap.contributions.map((c) => {
              const resolved = resolveContributionCents(
                c,
                snap.ageGroups,
                snap.projectHeadcount,
              );
              return {
                id: c.id,
                label: c.label,
                kind: c.kind,
                amountCents: c.amountCents,
                adultsOnly: c.adultsOnly,
                resolvedTotalCents: resolved.totalCents,
                guestCount: resolved.guestCount,
                receivedAt: c.receivedAt,
                notes: c.notes,
              };
            })}
            adultCount={adultHeadcount(snap.ageGroups, snap.projectHeadcount)}
            totalGuestCount={snap.projectHeadcountTotal}
            totalCents={snap.budget.contributionsCents}
            receivedCents={snap.budget.contributionsReceivedCents}
            locale={locale}
            t={t}
          />
        }
      />
    </div>
  );
}
