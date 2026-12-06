"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { reorderCategoriesAction } from "@/app/actions";
import { CategoryIcon } from "@/components/category-icon";
import { SortableList } from "@/components/sortable-list";
import { Badge, Card } from "@/components/ui";
import type { BudgetState } from "@/domain/budget";
import { formatMoney } from "@/domain/money";
import { tr, type Dictionary, type Locale } from "@/i18n";

export interface CategoryRowView {
  id: string;
  name: string;
  icon: string;
  offerCount: number;
  venueCount: number;
  subtitle: string;
  plannedCents: number;
  budgetCents: number | null;
  state: BudgetState;
}

export function CostsCategoriesClient({
  projectId,
  initialCategories,
  locale,
  t,
}: {
  projectId: string;
  initialCategories: CategoryRowView[];
  locale: Locale;
  t: Dictionary;
}) {
  const [rows, setOptimisticRows] = useOptimistic(initialCategories);
  const [, startTransition] = useTransition();

  const handleReorder = (next: CategoryRowView[]) => {
    startTransition(async () => {
      setOptimisticRows(next);
      await reorderCategoriesAction(
        projectId,
        next.map((c) => c.id),
      );
    });
  };

  return (
    <Card className="overflow-hidden">
      <SortableList
        items={rows}
        onReorder={handleReorder}
        handleLabel={t.help.dragReorderHint}
        renderItem={(cat, handle) => {
          const limit = cat.budgetCents;
          const pct =
            limit && limit > 0
              ? Math.min(100, Math.round((cat.plannedCents / limit) * 100))
              : null;

          return (
            <div className="p-3.5 sm:p-4 flex items-center gap-2 sm:gap-3 min-w-0 hover:bg-[var(--surface-subtle)]/55 transition-colors">
              {handle}
              <Link
                href={`/p/${projectId}/costs/${cat.id}`}
                className="pressable group flex-1 min-w-0 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="h-10 w-10 shrink-0 rounded-2xl bg-[var(--accent-soft)] inline-flex items-center justify-center text-[var(--accent)] transition-transform duration-200 group-hover:scale-105">
                    <CategoryIcon icon={cat.icon} className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="text-sm font-semibold tracking-tight truncate">
                        {cat.name}
                      </span>
                      {cat.offerCount > 0 ? (
                        <Badge tone="accent" className="shrink-0">
                          {tr(t.costs.offersCount, { count: cat.offerCount })}
                        </Badge>
                      ) : null}
                      {cat.venueCount > 0 ? (
                        <Badge className="shrink-0">
                          {tr(t.costs.inLocationsCount, { count: cat.venueCount })}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-[var(--muted)] truncate mt-0.5">
                      {cat.subtitle}
                    </p>
                    {pct !== null ? (
                      <div className="mt-2 h-1.5 w-full max-w-44 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            cat.state === "over"
                              ? "bg-[var(--danger)]"
                              : cat.state === "warning"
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
                      {cat.plannedCents > 0
                        ? formatMoney(cat.plannedCents, locale, false)
                        : "—"}
                    </p>
                    {limit !== null ? (
                      <p className="text-[11px] text-[var(--muted)] tabular">
                        / {formatMoney(limit, locale, false)}
                      </p>
                    ) : null}
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--muted)] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                </div>
              </Link>
            </div>
          );
        }}
      />
    </Card>
  );
}
