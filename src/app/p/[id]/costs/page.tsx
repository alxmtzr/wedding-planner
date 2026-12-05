import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { InfoPopover } from "@/components/info-popover";
import { Card, SectionHeader } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
import { formatMoney } from "@/domain/money";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProjectSnapshot } from "@/server/services/summary";
import { CostsCategoriesClient, type CategoryRowView } from "./costs-categories-client";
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

  const rows: CategoryRowView[] = snap.categories.map((cat) => {
    const catOffers = snap.offers.filter((o) => o.offer.categoryId === cat.id);
    const activeOffer = catOffers.find((o) => isActiveOffer(o.offer));
    const cb = catBudgetById.get(cat.id);
    return {
      id: cat.id,
      name: cat.name,
      icon: cat.icon,
      offerCount: catOffers.length,
      subtitle: activeOffer
        ? `${activeOffer.offer.vendorName} · ${t.costs.statuses[activeOffer.offer.status]}`
        : t.costs.noOffersYet,
      plannedCents: cb?.plannedCents ?? 0,
      budgetCents: cat.budgetCents,
      state: cb?.state ?? "none",
    };
  });

  return (
    <div className="space-y-6 min-w-0">
      <SectionHeader
        title={t.costs.title}
        subtitle={t.costs.subtitle}
        info={
          <InfoPopover
            title={t.help.costsArchitectureTitle}
            text={t.help.costsArchitecture}
          />
        }
        action={<NewCategorySheet projectId={id} t={t} />}
      />

      {/* Budget KPI summary bar */}
      <Card className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-xs text-[var(--muted)]">
            <span className="truncate">{t.dashboard.planned}</span>
            <InfoPopover
              title={t.help.budgetOverviewTitle}
              text={t.help.budgetOverview}
            />
          </div>
          <p className="text-lg sm:text-xl font-semibold tabular mt-0.5 truncate">
            {formatMoney(snap.budget.plannedCents, locale, false)}
          </p>
          {snap.budget.totalBudgetCents !== null ? (
            <p className="text-[11px] text-[var(--muted)] tabular truncate">
              {t.dashboard.budgetLimit}: {formatMoney(snap.budget.totalBudgetCents, locale, false)}
            </p>
          ) : null}
        </div>
        <div className="min-w-0">
          <p className="text-xs text-[var(--muted)] truncate">{t.dashboard.booked}</p>
          <p className="text-lg sm:text-xl font-semibold tabular mt-0.5 truncate">
            {formatMoney(snap.budget.bookedCents, locale, false)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-[var(--muted)] truncate">{t.dashboard.paid}</p>
          <p className="text-lg sm:text-xl font-semibold tabular text-[var(--ok)] mt-0.5 truncate">
            {formatMoney(snap.budget.paidCents, locale, false)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-[var(--muted)] truncate">{t.dashboard.open}</p>
          <p className="text-lg sm:text-xl font-semibold tabular mt-0.5 truncate">
            {formatMoney(snap.budget.openCents, locale, false)}
          </p>
        </div>
      </Card>

      {snap.budget.overlaps.length > 0 ? (
        <Card className="p-3.5 flex items-center gap-2.5 text-xs text-[var(--warn)] border-[var(--warn)]/30">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="break-words min-w-0">
            {tr(t.dashboard.overlapWarning, { categories: overlapNames })}
          </span>
        </Card>
      ) : null}

      <CostsCategoriesClient
        projectId={id}
        initialCategories={rows}
        locale={locale}
        t={t}
      />
    </div>
  );
}
