import { notFound } from "next/navigation";
import { HeadcountModeBanner } from "@/components/headcount-mode-banner";
import { BackPill, SectionHeader } from "@/components/ui";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProjectSnapshot } from "@/server/services/summary";
import { CategoryOffersClient, NewOfferSheet } from "./category-offers-client";

export const dynamic = "force-dynamic";

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ id: string; categoryId: string }>;
}) {
  await requireUser();
  const { id, categoryId } = await params;
  const snap = getProjectSnapshot(getDb(), id);
  if (!snap) notFound();

  const category = snap.categories.find((c) => c.id === categoryId);
  if (!category) notFound();

  const { locale, t } = await getServerI18n();
  const catOffers = snap.offers
    .filter((co) => co.offer.categoryId === categoryId)
    .map((co) => ({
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
    }));

  return (
    <div className="space-y-5 min-w-0">
      <BackPill href={`/p/${id}/costs`}>{t.costs.title}</BackPill>

      <SectionHeader
        title={category.name}
        action={<NewOfferSheet projectId={id} categoryId={categoryId} t={t} />}
      />

      <HeadcountModeBanner
        projectId={id}
        headcountMode={snap.project.headcountMode}
        plannedCount={snap.projectHeadcountTotal}
        guestListCount={snap.guestSummary.expected}
        t={t}
      />

      <CategoryOffersClient
        projectId={id}
        categoryId={categoryId}
        offers={catOffers}
        locale={locale}
        t={t}
      />
    </div>
  );
}
