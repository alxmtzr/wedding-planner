import { notFound } from "next/navigation";
import { HeadcountModeBanner } from "@/components/headcount-mode-banner";
import { BackPill, Card, SectionHeader } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProjectSnapshot } from "@/server/services/summary";
import { CompareClient } from "./compare-client";

export const dynamic = "force-dynamic";

export default async function CompareOffersPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string; ids?: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const { categoryId, ids } = await searchParams;

  const snap = getProjectSnapshot(getDb(), id);
  if (!snap) notFound();

  const { locale, t } = await getServerI18n();
  const idList = ids ? ids.split(",").filter(Boolean) : [];

  const compared = snap.offers.filter((co) => {
    if (idList.length > 0) return idList.includes(co.offer.id);
    if (categoryId) return co.offer.categoryId === categoryId;
    return false;
  });

  const comparedIds = new Set(compared.map((co) => co.offer.id));

  // Suggested external fallback costs per category:
  // 1. Sum of active GENERAL offers outside the compared set (venueOfferIds.length === 0)
  //    (Venue-scoped external offers are already merged directly into their assigned Venue's package!)
  // 2. Otherwise fall back to the category's configured budget (if set).
  const defaultExternalCosts: Record<string, number> = {};
  for (const co of snap.offers) {
    if (
      comparedIds.has(co.offer.id) ||
      !isActiveOffer(co.offer) ||
      co.offer.venueOfferIds.length > 0
    ) {
      continue;
    }
    for (const [catId, cents] of Object.entries(co.totals.byCategory)) {
      if (cents > 0) {
        defaultExternalCosts[catId] = (defaultExternalCosts[catId] ?? 0) + cents;
      }
    }
  }
  for (const cat of snap.categories) {
    if (defaultExternalCosts[cat.id] === undefined && cat.budgetCents && cat.budgetCents > 0) {
      defaultExternalCosts[cat.id] = cat.budgetCents;
    }
  }

  const catNameById = new Map(snap.categories.map((c) => [c.id, c.name]));
  const backHref = categoryId ? `/p/${id}/costs/${categoryId}` : `/p/${id}/costs`;

  return (
    <div className="space-y-5 min-w-0">
      <BackPill href={backHref}>
        {categoryId ? (catNameById.get(categoryId) ?? t.costs.title) : t.costs.title}
      </BackPill>

      <SectionHeader title={t.costs.comparisonTitle} />

      <HeadcountModeBanner
        projectId={id}
        headcountMode={snap.project.headcountMode}
        expectedCount={snap.guestSummary.expected}
        confirmedCount={snap.guestSummary.rsvp.yes}
        t={t}
      />

      {compared.length < 2 ? (
        <Card className="p-8 text-center text-sm text-[var(--muted)]">
          {t.costs.comparisonEmpty}
        </Card>
      ) : (
        <CompareClient
          projectId={id}
          offers={compared.map((co) => {
            const pkg =
              co.offer.categoryId === snap.venueCategoryId
                ? snap.venuePackages[co.offer.id]
                : undefined;
            return {
              id: co.offer.id,
              vendorName: co.offer.vendorName,
              status: co.offer.status,
              isSelected: co.offer.isSelected,
              rating: co.offer.rating,
              capacity: co.offer.capacity,
              pros: co.offer.pros,
              cons: co.offer.cons,
              totals: pkg ? pkg.mergedTotals : co.totals,
            };
          })}
          categories={snap.categories.map((c) => ({ id: c.id, name: c.name }))}
          defaultExternalCosts={defaultExternalCosts}
          locale={locale}
          t={t}
        />
      )}
    </div>
  );
}
