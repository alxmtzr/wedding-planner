import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ChevronRight } from "lucide-react";
import { CategoryIcon } from "@/components/category-icon";
import { Badge, Card, SectionHeader } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
import { formatMoney } from "@/domain/money";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProjectSnapshot } from "@/server/services/summary";
import { NewCategorySheet } from "./new-category-sheet";

export const dynamic = "force-dynamic";

export default async function CostsOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const snap = getProjectSnapshot(getDb(), id);
  if (!snap) notFound();

  const { locale, t } = await getServerI18n();
  const catBudgetById = new Map(snap.budget.categories.map((c) => [c.categoryId, c]));
  const catNameById = new Map(snap.categories.map((c) => [c.id, c.name]));

  const overlapNames = snap.budget.overlaps
    .map((o) => catNameById.get(o.categoryId) ?? o.categoryId)
    .join(", ");

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.costs.title}
        subtitle={t.costs.subtitle}
        action={<NewCategorySheet projectId={id} t={t} />}
      />

      {/* Budget KPI summary bar */}
      <Card className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-xs text-[var(--muted)]">{t.dashboard.planned}</p>
          <p className="text-xl font-semibold tabular mt-0.5">
            {formatMoney(snap.budget.plannedCents, locale, false)}
          </p>
          {snap.budget.totalBudgetCents !== null ? (
            <p className="text-[11px] text-[var(--muted)] tabular">
              {t.dashboard.budgetLimit}: {formatMoney(snap.budget.totalBudgetCents, locale, false)}
            </p>
          ) : null}
        </div>
        <div>
          <p className="text-xs text-[var(--muted)]">{t.dashboard.booked}</p>
          <p className="text-xl font-semibold tabular mt-0.5">
            {formatMoney(snap.budget.bookedCents, locale, false)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--muted)]">{t.dashboard.paid}</p>
          <p className="text-xl font-semibold tabular text-[var(--ok)] mt-0.5">
            {formatMoney(snap.budget.paidCents, locale, false)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--muted)]">{t.dashboard.open}</p>
          <p className="text-xl font-semibold tabular mt-0.5">
            {formatMoney(snap.budget.openCents, locale, false)}
          </p>
        </div>
      </Card>

      {snap.budget.overlaps.length > 0 ? (
        <Card className="p-3.5 flex items-center gap-2.5 text-xs text-[var(--warn)] border-[var(--warn)]/30">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{tr(t.dashboard.overlapWarning, { categories: overlapNames })}</span>
        </Card>
      ) : null}

      {/* Apple-style inset grouped category list */}
      <Card className="divide-y divide-[var(--separator)]">
        {snap.categories.map((cat) => {
          const catOffers = snap.offers.filter((o) => o.offer.categoryId === cat.id);
          const activeOffer = catOffers.find((o) => isActiveOffer(o.offer));
          const cb = catBudgetById.get(cat.id);
          const planned = cb?.plannedCents ?? 0;
          const limit = cat.budgetCents;
          const pct = limit && limit > 0 ? Math.min(100, Math.round((planned / limit) * 100)) : null;

          return (
            <Link
              key={cat.id}
              href={`/p/${id}/costs/${cat.id}`}
              className="p-4 flex items-center justify-between gap-3 hover:bg-[var(--surface-subtle)]/60 transition-colors first:rounded-t-2xl last:rounded-b-2xl"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="h-10 w-10 shrink-0 rounded-xl bg-[var(--surface-subtle)] inline-flex items-center justify-center text-[var(--accent)]">
                  <CategoryIcon icon={cat.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold truncate">{cat.name}</span>
                    {catOffers.length > 0 ? (
                      <Badge>
                        {tr(t.costs.offersCount, { count: catOffers.length })}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-[var(--muted)] truncate mt-0.5">
                    {activeOffer
                      ? `${activeOffer.offer.vendorName} · ${t.costs.statuses[activeOffer.offer.status]}`
                      : t.costs.noOffersYet}
                  </p>
                  {pct !== null ? (
                    <div className="mt-1.5 h-1.5 w-36 sm:w-48 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          cb?.state === "over"
                            ? "bg-[var(--danger)]"
                            : cb?.state === "warning"
                              ? "bg-[var(--warn)]"
                              : "bg-[var(--accent)]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <p className="text-sm font-semibold tabular">
                    {planned > 0 ? formatMoney(planned, locale, false) : "—"}
                  </p>
                  {limit !== null ? (
                    <p className="text-[11px] text-[var(--muted)] tabular">
                      / {formatMoney(limit, locale, false)}
                    </p>
                  ) : null}
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
              </div>
            </Link>
          );
        })}
      </Card>
    </div>
  );
}
