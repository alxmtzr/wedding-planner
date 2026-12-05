import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Star } from "lucide-react";
import { Badge, Card, SectionHeader } from "@/components/ui";
import { formatMoney } from "@/domain/money";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProjectSnapshot } from "@/server/services/summary";
import { EditOfferSheet, OfferItemsAndPaymentsClient } from "./offer-detail-client";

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

  const itemAmounts = Object.fromEntries(
    co.totals.items.map((r) => [r.itemId, { amountCents: r.amountCents, counted: r.counted }]),
  );

  return (
    <div className="space-y-5">
      <Link
        href={`/p/${id}/costs/${co.offer.categoryId}`}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--accent)] font-medium"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{category?.name ?? t.costs.title}</span>
      </Link>

      <SectionHeader
        title={co.offer.vendorName}
        action={
          <EditOfferSheet
            projectId={id}
            offer={co.offer}
            ageGroups={snap.ageGroups}
            projectHeadcountTotal={snap.projectHeadcountTotal}
            t={t}
          />
        }
      />

      {/* Offer Totals Hero Card */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-[var(--muted)]">{t.costs.total}</p>
          <p className="text-3xl font-semibold tabular">
            {formatMoney(co.totals.totalCents, locale)}
          </p>
          {co.totals.perGuestCents !== null ? (
            <p className="text-xs text-[var(--muted)] tabular">
              {formatMoney(co.totals.perGuestCents, locale)} ·{" "}
              {tr(t.costs.perGuest, { count: co.totals.headcount })}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            tone={
              co.offer.status === "booked"
                ? "ok"
                : co.offer.status === "rejected"
                  ? "danger"
                  : "neutral"
            }
          >
            {t.costs.statuses[co.offer.status]}
          </Badge>
          {co.offer.rating ? (
            <Badge tone="warn">
              <Star className="h-3 w-3 fill-current" />
              {co.offer.rating}/5
            </Badge>
          ) : null}
          {co.offer.capacity ? (
            <Badge tone={co.totals.overCapacity ? "danger" : "neutral"}>
              max. {co.offer.capacity}
            </Badge>
          ) : null}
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

      {(co.offer.pros.length > 0 || co.offer.cons.length > 0 || co.offer.notes) && (
        <Card className="p-5 grid sm:grid-cols-2 gap-4 text-sm">
          {co.offer.pros.length > 0 ? (
            <div>
              <p className="text-xs font-semibold text-[var(--ok)] mb-1">+ Pros</p>
              <ul className="space-y-0.5 text-xs">
                {co.offer.pros.map((p, idx) => (
                  <li key={idx}>• {p}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {co.offer.cons.length > 0 ? (
            <div>
              <p className="text-xs font-semibold text-[var(--danger)] mb-1">− Cons</p>
              <ul className="space-y-0.5 text-xs">
                {co.offer.cons.map((c, idx) => (
                  <li key={idx}>• {c}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {co.offer.notes ? (
            <p className="sm:col-span-2 text-xs text-[var(--muted)] whitespace-pre-line">
              {co.offer.notes}
            </p>
          ) : null}
        </Card>
      )}

      <OfferItemsAndPaymentsClient
        projectId={id}
        offer={co.offer}
        items={co.items}
        itemAmounts={itemAmounts}
        payments={co.payments}
        categories={snap.categories.map((c) => ({ id: c.id, name: c.name }))}
        ageGroups={snap.ageGroups}
        headcount={co.headcount}
        locale={locale}
        t={t}
      />
    </div>
  );
}
