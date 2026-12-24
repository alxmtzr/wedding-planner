import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Building2, ChevronDown, Copy, Star } from "lucide-react";
import { duplicateOfferAction } from "@/app/actions";
import { OfferExportMenu } from "@/components/offer-export-menu";
import { BackPill, Badge, Card, SectionHeader } from "@/components/ui";
import { pluralizeAgeGroup } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import {
  formatSnapshotOfferTxtVariants,
  getProjectSnapshot,
} from "@/server/services/summary";
import {
  EditOfferSheet,
  OfferBudgetSelectControl,
  OfferItemsAndPaymentsClient,
  type LinkedExternalOfferView,
} from "./offer-detail-client";

export const dynamic = "force-dynamic";

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ id: string; offerId: string }>;
}) {
  await requireUser();
  const { id, offerId } = await params;
  const snap = getProjectSnapshot(getDb(), id);
  if (!snap) notFound();

  const co = snap.offers.find((o) => o.offer.id === offerId);
  if (!co) notFound();

  const category = snap.categories.find((c) => c.id === co.offer.categoryId);
  const { locale, t } = await getServerI18n();

  const isVenueOffer = snap.venueCategoryId === co.offer.categoryId;
  const venuePkg = isVenueOffer ? snap.venuePackages[co.offer.id] : undefined;

  const venueOffers = snap.venueCategoryId
    ? snap.offers.filter(
        (o) =>
          o.offer.categoryId === snap.venueCategoryId && o.offer.status !== "rejected",
      )
    : [];
  const venueOptions = venueOffers.map((vo) => ({
    id: vo.offer.id,
    vendorName: vo.offer.vendorName,
  }));
  const venueNameById = new Map(venueOffers.map((vo) => [vo.offer.id, vo.offer.vendorName]));

  const catNameById = new Map(snap.categories.map((c) => [c.id, c.name]));

  const linkedExternalOffers: LinkedExternalOfferView[] = isVenueOffer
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
          categoryName: catNameById.get(eo.offer.categoryId) ?? "",
          status: eo.offer.status,
          isSelected: eo.offer.isSelected,
          totalCents: eo.totals.totalCents,
        }))
    : [];

  // Categories covered by sibling venues that are not yet covered on this venue package
  const missingComparisonCategories =
    isVenueOffer && venueOffers.length >= 2
      ? (() => {
          const siblingCovered = new Set<string>();
          for (const vo of venueOffers) {
            if (vo.offer.id === co.offer.id) continue;
            const p = snap.venuePackages[vo.offer.id];
            const byCat = p ? p.mergedTotals.byCategory : vo.totals.byCategory;
            for (const cid of Object.keys(byCat)) {
              if (cid !== snap.venueCategoryId) siblingCovered.add(cid);
            }
          }
          const myCovered = new Set(
            Object.keys(venuePkg ? venuePkg.mergedTotals.byCategory : co.totals.byCategory),
          );
          return snap.categories
            .filter(
              (c) =>
                c.id !== snap.venueCategoryId &&
                siblingCovered.has(c.id) &&
                !myCovered.has(c.id),
            )
            .map((c) => ({ id: c.id, name: c.name }));
        })()
      : [];

  const itemAmounts = Object.fromEntries(
    co.totals.items.map((r) => [r.itemId, { amountCents: r.amountCents, counted: r.counted }]),
  );

  const headcountSourceLabel = co.offer.headcountOverride
    ? t.costs.headcountSourceOverride
    : snap.project.headcountMode === "confirmed_only"
      ? t.costs.headcountSourceConfirmed
      : t.costs.headcountSourceGuestList;

  const headcountBreakdown = snap.ageGroups
    .filter((ag) => (co.headcount[ag.id] ?? 0) > 0)
    .map((ag) => {
      const n = co.headcount[ag.id] ?? 0;
      return `${n} ${pluralizeAgeGroup(ag.name, n, locale)}`;
    })
    .join(" · ");

  const heroTotalCents = venuePkg ? venuePkg.packageTotalCents : co.totals.totalCents;
  const heroPerGuestCents = venuePkg ? venuePkg.packagePerGuestCents : co.totals.perGuestCents;
  const txtVariants = formatSnapshotOfferTxtVariants(snap, co.offer.id, locale);
  const hasNotesOrProsCons =
    co.offer.pros.length > 0 || co.offer.cons.length > 0 || Boolean(co.offer.notes);

  return (
    <div className="space-y-4 min-w-0">
      <BackPill href={isVenueOffer ? `/p/${id}/costs` : `/p/${id}/costs/${co.offer.categoryId}`}>
        {isVenueOffer ? t.costs.title : (category?.name ?? t.costs.title)}
      </BackPill>

      <SectionHeader
        title={co.offer.vendorName}
        action={
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <OfferExportMenu
              projectId={id}
              offerId={co.offer.id}
              exportTxt={txtVariants.clean}
              exportTxtDetailed={txtVariants.detailed}
              t={t}
            />
            <form action={duplicateOfferAction.bind(null, id, co.offer.id)}>
              <button
                type="submit"
                data-testid="duplicate-offer-btn"
                title={t.costs.duplicateOffer}
                aria-label={t.costs.duplicateOffer}
                className="pressable min-h-9 px-3 rounded-full btn-secondary-glass text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer text-[var(--foreground)]"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{t.costs.duplicateOffer}</span>
              </button>
            </form>
            <EditOfferSheet
              projectId={id}
              offer={co.offer}
              isVenueOffer={isVenueOffer}
              venues={venueOptions}
              ageGroups={snap.ageGroups}
              projectHeadcount={snap.projectHeadcount}
              projectHeadcountTotal={snap.projectHeadcountTotal}
              t={t}
            />
          </div>
        }
      />

      {/* Unified Offer / Venue Package Hero Card (Totals + Metadata + Budget Selection + Inline Headcount Switcher) */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-[var(--muted)]">
              {isVenueOffer ? t.costs.packageTotal : t.costs.total}
            </p>
            <p className="text-[32px] leading-tight font-semibold tracking-[-0.028em] tabular">
              {formatMoney(heroTotalCents, locale)}
            </p>
            {venuePkg && venuePkg.externalTotalCents > 0 ? (
              <p className="text-xs text-[var(--muted)] tabular break-words">
                {tr(t.costs.venueOfferPart, {
                  amount: formatMoney(venuePkg.venueDirectCents, locale),
                })}{" "}
                ·{" "}
                <span className="text-[var(--accent)] font-medium">
                  {tr(t.costs.externalPart, {
                    amount: formatMoney(venuePkg.externalTotalCents, locale),
                  })}
                </span>
              </p>
            ) : null}
            {heroPerGuestCents !== null ? (
              <p className="text-xs text-[var(--muted)] tabular break-words">
                {formatMoney(heroPerGuestCents, locale)} ·{" "}
                {tr(t.costs.perGuest, { count: co.totals.headcount })}
              </p>
            ) : null}
            {headcountBreakdown ? (
              <p className="text-[11px] text-[var(--muted)] tabular break-words">
                {headcountBreakdown} — {headcountSourceLabel}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted)]">
              <span
                className={
                  co.offer.status === "booked"
                    ? "text-[var(--ok)] font-medium"
                    : co.offer.status === "rejected"
                      ? "text-[var(--danger)] font-medium"
                      : ""
                }
              >
                {t.costs.statuses[co.offer.status]}
              </span>
              {!isVenueOffer ? (
                co.offer.venueOfferIds.length > 0 ? (
                  co.offer.venueOfferIds.map((vid) => {
                    const vName = venueNameById.get(vid);
                    if (!vName) return null;
                    return (
                      <Link
                        key={vid}
                        href={`/p/${id}/offers/${vid}`}
                        className="inline-flex items-center gap-1 hover:text-[var(--foreground)] transition-colors"
                      >
                        · <Building2 className="h-3 w-3 shrink-0" />
                        <span>{vName}</span>
                      </Link>
                    );
                  })
                ) : null
              ) : null}
              {co.offer.rating ? (
                <span className="inline-flex items-center gap-0.5 tabular">
                  · <Star className="h-3 w-3 fill-[var(--warn)] text-[var(--warn)]" />{" "}
                  {co.offer.rating}/5
                </span>
              ) : null}
              {co.offer.capacity ? (
                <span className={co.totals.overCapacity ? "text-[var(--danger)] font-medium" : ""}>
                  · max. {co.offer.capacity}
                </span>
              ) : null}
            </div>

            {co.offer.status !== "rejected" ? (
              <OfferBudgetSelectControl
                projectId={id}
                offerId={co.offer.id}
                status={co.offer.status}
                isSelected={co.offer.isSelected}
                t={t}
              />
            ) : null}
          </div>
        </div>
      </Card>

      {co.totals.overCapacity && co.offer.capacity ? (
        <Card className="p-3.5 flex items-center gap-2 text-xs text-[var(--danger)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {tr(t.costs.overCapacityWarning, {
              headcount: co.totals.headcount,
              capacity: co.offer.capacity,
            })}
          </span>
        </Card>
      ) : null}

      {/* Progressively disclosed Notes & Pros/Cons so Cost Items stay above the fold */}
      {hasNotesOrProsCons ? (
        <Card className="px-4 py-3 sm:px-5 sm:py-3.5 text-sm">
          <details className="group" open={co.items.length === 0}>
            <summary className="list-none cursor-pointer flex items-center justify-between gap-2 text-xs font-semibold text-[var(--foreground)] select-none">
              <span className="inline-flex items-center gap-2 min-w-0">
                <span>{t.costs.notesAndProsConsTitle}</span>
                {co.offer.pros.length > 0 ? (
                  <Badge tone="ok">+{co.offer.pros.length}</Badge>
                ) : null}
                {co.offer.cons.length > 0 ? (
                  <Badge tone="danger">−{co.offer.cons.length}</Badge>
                ) : null}
              </span>
              <ChevronDown className="h-4 w-4 text-[var(--muted)] transition-transform duration-200 group-open:rotate-180 shrink-0" />
            </summary>

            <div className="space-y-3.5 pt-3.5 mt-3 hairline-t">
              {(co.offer.pros.length > 0 || co.offer.cons.length > 0) && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {co.offer.pros.length > 0 ? (
                    <div className="rounded-2xl bg-[var(--ok)]/7 border border-[var(--ok)]/16 p-3.5 space-y-1.5">
                      <p className="text-xs font-semibold text-[var(--ok)]">+ {t.costs.pros}</p>
                      <ul className="space-y-1 text-xs leading-relaxed">
                        {co.offer.pros.map((p, idx) => (
                          <li key={idx}>• {p}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {co.offer.cons.length > 0 ? (
                    <div className="rounded-2xl bg-[var(--danger)]/7 border border-[var(--danger)]/16 p-3.5 space-y-1.5">
                      <p className="text-xs font-semibold text-[var(--danger)]">− {t.costs.cons}</p>
                      <ul className="space-y-1 text-xs leading-relaxed">
                        {co.offer.cons.map((c, idx) => (
                          <li key={idx}>• {c}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              )}
              {co.offer.notes ? (
                <p className="text-xs text-[var(--muted)] leading-relaxed whitespace-pre-line">
                  {co.offer.notes}
                </p>
              ) : null}
            </div>
          </details>
        </Card>
      ) : null}

      <OfferItemsAndPaymentsClient
        projectId={id}
        offer={co.offer}
        isVenueOffer={isVenueOffer}
        offerTotalCents={venuePkg ? venuePkg.venueDirectCents : co.totals.totalCents}
        items={co.items}
        itemAmounts={itemAmounts}
        linkedExternalOffers={linkedExternalOffers}
        missingComparisonCategories={missingComparisonCategories}
        payments={co.payments}
        brideLabel={snap.project.partner1.trim() || t.costs.payers.bride}
        groomLabel={snap.project.partner2.trim() || t.costs.payers.groom}
        categories={snap.categories.map((c) => ({ id: c.id, name: c.name }))}
        ageGroups={snap.ageGroups}
        headcount={co.headcount}
        locale={locale}
        t={t}
      />
    </div>
  );
}
