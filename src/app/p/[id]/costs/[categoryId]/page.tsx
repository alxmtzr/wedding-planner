import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Building2 } from "lucide-react";
import { HeadcountModeBanner } from "@/components/headcount-mode-banner";
import { BackPill, Badge, Card, SectionHeader } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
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
  type VenueOption,
} from "./category-offers-client";

export const dynamic = "force-dynamic";

export default async function CategoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; categoryId: string }>;
  searchParams: Promise<{ venueId?: string }>;
}) {
  await requireUser();
  const { id, categoryId } = await params;
  const { venueId } = await searchParams;
  const snap = getProjectSnapshot(getDb(), id);
  if (!snap) notFound();

  const category = snap.categories.find((c) => c.id === categoryId);
  if (!category) notFound();

  const { locale, t } = await getServerI18n();
  const isVenueCategory = snap.venueCategoryId === categoryId;

  const venueOffers = snap.venueCategoryId
    ? snap.offers.filter((o) => o.offer.categoryId === snap.venueCategoryId)
    : [];

  const venueOptions: VenueOption[] = venueOffers
    .filter((o) => o.offer.status !== "rejected")
    .map((o) => ({ id: o.offer.id, vendorName: o.offer.vendorName }));

  const venueNameById = new Map(venueOffers.map((o) => [o.offer.id, o.offer.vendorName]));

  const allVenueCoveredCatIds = new Set<string>();
  if (isVenueCategory) {
    for (const vo of venueOffers) {
      if (vo.offer.status === "rejected") continue;
      const pkg = snap.venuePackages[vo.offer.id];
      const byCat = pkg ? pkg.mergedTotals.byCategory : vo.totals.byCategory;
      for (const cid of Object.keys(byCat)) {
        if (cid !== categoryId) allVenueCoveredCatIds.add(cid);
      }
    }
  }

  const catOffers: OfferSummaryItem[] = snap.offers
    .filter((co) => co.offer.categoryId === categoryId)
    .map((co) => {
      const txtVariants = formatSnapshotOfferTxtVariants(snap, co.offer.id, locale);
      if (isVenueCategory) {
        const pkg = snap.venuePackages[co.offer.id];
        const merged = pkg ? pkg.mergedTotals : co.totals;
        const coveredIds = Object.keys(merged.byCategory);
        const coveredCategoryNames = snap.categories
          .filter((c) => c.id !== categoryId && coveredIds.includes(c.id))
          .map((c) => c.name);
        const missingCategoryNames =
          venueOffers.length >= 2 && co.offer.status !== "rejected"
            ? snap.categories
                .filter(
                  (c) =>
                    c.id !== categoryId &&
                    allVenueCoveredCatIds.has(c.id) &&
                    !coveredIds.includes(c.id),
                )
                .map((c) => c.name)
            : [];
        const linkedCount = snap.offers.filter(
          (eo) =>
            eo.offer.categoryId !== categoryId &&
            eo.offer.venueOfferIds.includes(co.offer.id) &&
            eo.offer.status !== "rejected",
        ).length;

        return {
          id: co.offer.id,
          vendorName: co.offer.vendorName,
          status: co.offer.status,
          isSelected: co.offer.isSelected,
          rating: co.offer.rating,
          capacity: co.offer.capacity,
          totalCents: pkg ? pkg.packageTotalCents : co.totals.totalCents,
          venueDirectCents: pkg ? pkg.venueDirectCents : co.totals.totalCents,
          externalTotalCents: pkg ? pkg.externalTotalCents : 0,
          perGuestCents: pkg ? pkg.packagePerGuestCents : co.totals.perGuestCents,
          headcount: co.totals.headcount,
          overCapacity: co.totals.overCapacity,
          itemCount: co.items.length + linkedCount,
          coveredCategoryNames,
          missingCategoryNames,
          exportTxt: txtVariants.clean,
          exportTxtDetailed: txtVariants.detailed,
        };
      }

      const venueScopeNames = co.offer.venueOfferIds
        .map((vid) => venueNameById.get(vid))
        .filter((n): n is string => Boolean(n));

      return {
        id: co.offer.id,
        vendorName: co.offer.vendorName,
        status: co.offer.status,
        isSelected: co.offer.isSelected,
        rating: co.offer.rating,
        capacity: co.offer.capacity,
        totalCents: co.totals.totalCents,
        perGuestCents: co.totals.perGuestCents,
        headcount: co.totals.headcount,
        overCapacity: co.totals.overCapacity,
        itemCount: co.items.length,
        venueScopeNames,
        exportTxt: txtVariants.clean,
        exportTxtDetailed: txtVariants.detailed,
      };
    });

  const venueContributions = !isVenueCategory
    ? collectCategoryVenueItems(
        categoryId,
        venueOffers.map((vo) => ({
          id: vo.offer.id,
          vendorName: vo.offer.vendorName,
          status: vo.offer.status,
          isSelected: vo.offer.isSelected,
          items: vo.items,
          totals: vo.totals,
        })),
      )
    : [];

  const defaultVenueIds =
    venueId && venueOptions.some((v) => v.id === venueId) ? [venueId] : [];

  return (
    <div className="space-y-5 min-w-0">
      <BackPill href={`/p/${id}/costs`}>{t.costs.title}</BackPill>

      <SectionHeader
        title={category.name}
        action={
          <NewOfferSheet
            projectId={id}
            categoryId={categoryId}
            isVenueCategory={isVenueCategory}
            venues={venueOptions}
            defaultVenueIds={defaultVenueIds}
            t={t}
          />
        }
      />

      <HeadcountModeBanner
        projectId={id}
        headcountMode={snap.project.headcountMode}
        expectedCount={snap.guestSummary.expected}
        confirmedCount={snap.guestSummary.rsvp.yes}
        t={t}
      />

      {/* Show items in this category that were entered inside Venues (e.g. Catering or Decor inside a Venue) */}
      {venueContributions.length > 0 ? (
        <section className="space-y-3 min-w-0">
          <div>
            <h2 className="text-sm font-semibold tracking-tight inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <span>{tr(t.costs.fromLocationsSection, { category: category.name })}</span>
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              {t.costs.fromLocationsSubtitle}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {venueContributions.map((vc) => {
              const active = isActiveOffer({ status: vc.status, isSelected: vc.isSelected });
              return (
                <Card
                  key={vc.venueOfferId}
                  className={`p-4 sm:p-5 space-y-3 ${
                    active ? "ring-1 ring-[var(--accent)]/50" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <Link
                        href={`/p/${id}/offers/${vc.venueOfferId}`}
                        className="text-sm font-semibold tracking-tight hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1"
                      >
                        <span className="truncate">{vc.venueName}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <Badge>{t.costs.statuses[vc.status]}</Badge>
                        {active ? <Badge tone="accent">{t.costs.selectedBadge}</Badge> : null}
                      </div>
                    </div>
                    <span className="text-base font-semibold tabular shrink-0">
                      {formatMoney(vc.totalCents, locale)}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--separator)] text-xs">
                    {vc.items.map((it) => (
                      <div
                        key={it.id}
                        className="py-1.5 flex items-center justify-between gap-2 min-w-0"
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className="truncate text-[var(--foreground)]">
                            {it.label}
                          </span>
                          {it.isExternal ? (
                            <Badge tone="warn">
                              {it.vendorOrigin
                                ? `${t.costs.externalBadge}: ${it.vendorOrigin}`
                                : t.costs.externalBadge}
                            </Badge>
                          ) : null}
                        </div>
                        <span className="tabular font-medium shrink-0">
                          {it.amountCents === 0
                            ? t.costs.includedNoExtra
                            : formatMoney(it.amountCents, locale)}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      <CategoryOffersClient
        projectId={id}
        categoryId={categoryId}
        isVenueCategory={isVenueCategory}
        venues={venueOptions}
        offers={catOffers}
        locale={locale}
        t={t}
      />
    </div>
  );
}
