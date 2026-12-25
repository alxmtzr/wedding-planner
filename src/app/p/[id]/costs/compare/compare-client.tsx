"use client";

import Link from "next/link";
import { AlertTriangle, Check, Scale, Star } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { selectOfferAction } from "@/app/actions";
import { Badge, Button, Card, Input } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
import { buildComparison } from "@/domain/comparison";
import { formatMoney, parseMoney } from "@/domain/money";
import type { OfferTotals } from "@/domain/offer";
import type { OfferStatus } from "@/domain/types";
import { tr, type Dictionary, type Locale } from "@/i18n";

export interface ComparableOfferView {
  id: string;
  vendorName: string;
  status: OfferStatus;
  isSelected: boolean;
  rating: number | null;
  capacity: number | null;
  pros: string[];
  cons: string[];
  totals: OfferTotals;
}

export function CompareClient({
  projectId,
  offers,
  categories,
  defaultExternalCosts,
  locale,
  t,
}: {
  projectId: string;
  offers: ComparableOfferView[];
  categories: { id: string; name: string }[];
  /** Suggested external fallback cost (in cents) per category from active external offers or category budgets. */
  defaultExternalCosts: Record<string, number>;
  locale: Locale;
  t: Dictionary;
}) {
  const [pending, startTransition] = useTransition();

  // First compute raw comparison to discover which categories are missing in some offers.
  const baseTable = useMemo(
    () =>
      buildComparison(
        offers.map((o) => ({ id: o.id, totals: o.totals })),
        categories.map((c) => c.id),
      ),
    [offers, categories],
  );

  const hasInitialExternal = baseTable.uncoveredCategoryIds.some(
    (cid) => (defaultExternalCosts[cid] ?? 0) > 0,
  );
  const [fairMode, setFairMode] = useState(hasInitialExternal);
  const [mobileLeftId, setMobileLeftId] = useState(offers[0]?.id ?? "");
  const [mobileRightId, setMobileRightId] = useState(offers[1]?.id ?? "");
  const [externalInputs, setExternalInputs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const [cid, cents] of Object.entries(defaultExternalCosts)) {
      if (cents > 0) init[cid] = String(cents / 100);
    }
    return init;
  });

  const externalCategoryCosts = useMemo(() => {
    if (!fairMode) return undefined;
    const map: Record<string, number> = {};
    for (const cid of baseTable.uncoveredCategoryIds) {
      const parsed = parseMoney(externalInputs[cid] ?? "");
      if (parsed !== null && parsed > 0) map[cid] = parsed;
    }
    return map;
  }, [fairMode, externalInputs, baseTable.uncoveredCategoryIds]);

  const table = useMemo(
    () =>
      buildComparison(
        offers.map((o) => ({ id: o.id, totals: o.totals })),
        categories.map((c) => c.id),
        { externalCategoryCosts },
      ),
    [offers, categories, externalCategoryCosts],
  );

  const catNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const uncoveredNames = baseTable.uncoveredCategoryIds
    .map((cid) => catNameById.get(cid) ?? cid)
    .join(", ");

  const mobilePair = useMemo(() => {
    const left = offers.find((o) => o.id === mobileLeftId) ?? offers[0];
    const right =
      offers.find((o) => o.id === mobileRightId && o.id !== left?.id) ??
      offers.find((o) => o.id !== left?.id) ??
      offers[1];
    return [left, right].filter(Boolean) as ComparableOfferView[];
  }, [offers, mobileLeftId, mobileRightId]);

  return (
    <div className="space-y-4 min-w-0">
      {baseTable.uncoveredCategoryIds.length > 0 ? (
        <Card className="p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Scale className="h-4 w-4 text-[var(--muted)] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{t.costs.fairCompareToggle}</p>
                <p className="text-[11px] text-[var(--muted)] truncate">{uncoveredNames}</p>
              </div>
            </div>
            <input
              type="checkbox"
              aria-label={t.costs.fairCompareToggle}
              checked={fairMode}
              onChange={(e) => setFairMode(e.target.checked)}
              className="ios-switch shrink-0"
            />
          </div>

          {fairMode ? (
            <div className="animate-expand grid sm:grid-cols-3 gap-3 pt-3 hairline-t">
              {baseTable.uncoveredCategoryIds.map((cid) => (
                <Input
                  key={cid}
                  inputMode="decimal"
                  label={tr(t.costs.externalEstimateLabel, {
                    category: catNameById.get(cid) ?? cid,
                  })}
                  placeholder="0,00"
                  value={externalInputs[cid] ?? ""}
                  onChange={(e) =>
                    setExternalInputs((prev) => ({ ...prev, [cid]: e.target.value }))
                  }
                />
              ))}
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Mobile Apple-style 2-column side-by-side comparison */}
      <div className="md:hidden space-y-3">
        {offers.length > 2 ? (
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Angebot 1"
              value={mobilePair[0]?.id ?? ""}
              onChange={(e) => setMobileLeftId(e.target.value)}
              className="h-9 px-3 rounded-full glass-input text-base font-medium truncate"
            >
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.vendorName}
                </option>
              ))}
            </select>
            <select
              aria-label="Angebot 2"
              value={mobilePair[1]?.id ?? ""}
              onChange={(e) => setMobileRightId(e.target.value)}
              className="h-9 px-3 rounded-full glass-input text-base font-medium truncate"
            >
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.vendorName}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <Card className="overflow-hidden divide-y divide-[var(--separator)]">
          {/* Header Pair */}
          <div className="grid grid-cols-2 divide-x divide-[var(--separator)]">
            {mobilePair.map((o) => {
              const isCheapest = table.cheapestOfferIds.includes(o.id);
              const effTotal = table.effectiveTotals[o.id];
              const effGuest = table.effectivePerGuest[o.id];
              return (
                <div key={o.id} className="p-3.5 space-y-1.5 min-w-0">
                  <Link
                    href={`/p/${projectId}/offers/${o.id}`}
                    className="block text-sm font-semibold tracking-tight truncate"
                  >
                    {o.vendorName}
                  </Link>
                  <p className="text-lg font-semibold tabular">
                    {formatMoney(effTotal, locale)}
                  </p>
                  <p className="text-[11px] text-[var(--muted)] tabular truncate">
                    {effGuest !== null ? `${formatMoney(effGuest, locale)} / Gast` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {isCheapest ? (
                      <span className="text-[var(--ok)] font-medium">
                        {t.costs.cheapestBadge}
                      </span>
                    ) : table.differenceToCheapest[o.id] > 0 ? (
                      <span className="text-[var(--warn)] font-medium tabular">
                        +{formatMoney(table.differenceToCheapest[o.id], locale)}
                      </span>
                    ) : null}
                    {o.rating ? (
                      <span className="inline-flex items-center gap-0.5 text-[var(--muted)] tabular">
                        · ★ {o.rating}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Category Rows */}
          {table.rows.map((row) => (
            <div key={row.categoryId}>
              <div className="px-3.5 py-1.5 bg-[var(--surface-subtle)]/55 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                {catNameById.get(row.categoryId) ?? row.categoryId}
              </div>
              <div className="grid grid-cols-2 divide-x divide-[var(--separator)]">
                {mobilePair.map((o) => {
                  const val = row.cells[o.id];
                  const extVal = row.externalCells[o.id];
                  const lowest = row.lowestOfferIds.includes(o.id);
                  return (
                    <div key={o.id} className="p-3 text-xs space-y-0.5 min-w-0">
                      {val === 0 ? (
                        <span className="text-[var(--ok)] font-medium">
                          {t.costs.includedNoExtra}
                        </span>
                      ) : val !== null ? (
                        <p className={`tabular font-semibold ${lowest ? "text-[var(--ok)]" : ""}`}>
                          {formatMoney(val, locale)}
                        </p>
                      ) : (
                        <p className="text-[var(--muted)]">
                          {extVal !== null
                            ? tr(t.costs.externalFallbackBadge, {
                                amount: formatMoney(extVal, locale, false),
                              })
                            : t.costs.notIncluded}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </Card>
      </div>

      {/* Desktop Full Table */}
      <Card className="hidden md:block overflow-x-auto max-w-full">
        <table className="w-full min-w-[480px] text-sm border-collapse">
          <thead>
            <tr className="hairline-b bg-[var(--surface-subtle)]/40">
              <th className="text-left p-3.5 sm:p-4 w-32 sm:w-44 font-medium text-xs text-[var(--muted)] sticky left-0 frosted z-10">
                {t.costs.categoryBreakdown}
              </th>
              {offers.map((o) => {
                const isCheapest = table.cheapestOfferIds.includes(o.id);
                const active = isActiveOffer(o);
                const effTotal = table.effectiveTotals[o.id];
                const extAdded = table.externalAddOnTotals[o.id];
                const effGuest = table.effectivePerGuest[o.id];

                return (
                  <th
                    key={o.id}
                    className={`text-left p-4 align-top min-w-56 ${
                      isCheapest ? "bg-[var(--ok)]/[0.03]" : ""
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/p/${projectId}/offers/${o.id}`}
                          className="font-semibold text-base tracking-tight hover:text-[var(--accent)] transition-colors"
                        >
                          {o.vendorName}
                        </Link>
                        {isCheapest ? (
                          <Badge tone="ok">{t.costs.cheapestBadge}</Badge>
                        ) : null}
                        {active ? (
                          <Badge tone="accent">{t.costs.selectedBadge}</Badge>
                        ) : null}
                      </div>

                      <p className="text-2xl font-semibold tracking-tight tabular">
                        {formatMoney(effTotal, locale)}
                      </p>

                      <div className="text-xs font-normal text-[var(--muted)] tabular space-y-0.5">
                        {extAdded > 0 ? (
                          <p>
                            {tr(t.costs.rawOfferTotal, {
                              amount: formatMoney(o.totals.totalCents, locale),
                            })}
                          </p>
                        ) : null}
                        {effGuest !== null ? (
                          <p>
                            {formatMoney(effGuest, locale)} ·{" "}
                            {tr(t.costs.perGuest, { count: o.totals.headcount })}
                          </p>
                        ) : null}
                        {table.differenceToCheapest[o.id] > 0 ? (
                          <p className="text-[var(--warn)] font-medium">
                            +{formatMoney(table.differenceToCheapest[o.id], locale)}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {o.rating ? (
                          <span className="inline-flex items-center gap-0.5 text-xs text-[var(--warn)]">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {o.rating}
                          </span>
                        ) : null}
                        {o.totals.overCapacity && o.capacity ? (
                          <span className="inline-flex items-center gap-1 text-xs text-[var(--danger)]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            max. {o.capacity}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--separator)]">
            {table.rows.map((row) => (
              <tr key={row.categoryId}>
                <td className="p-3.5 sm:p-4 text-xs font-medium text-[var(--muted)] sticky left-0 frosted z-10">
                  {catNameById.get(row.categoryId) ?? row.categoryId}
                </td>
                {offers.map((o) => {
                  const val = row.cells[o.id];
                  const extVal = row.externalCells[o.id];
                  const labels = row.itemLabels[o.id] ?? [];
                  const lowest = row.lowestOfferIds.includes(o.id);

                  return (
                    <td key={o.id} className="p-4 align-top space-y-1">
                      {val === 0 ? (
                        <div>
                          <Badge tone="ok">{t.costs.includedNoExtra}</Badge>
                        </div>
                      ) : val !== null ? (
                        <p
                          className={`tabular font-semibold ${
                            lowest ? "text-[var(--ok)]" : ""
                          }`}
                        >
                          {formatMoney(val, locale)}
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge>{t.costs.notIncluded}</Badge>
                          {extVal !== null ? (
                            <Badge tone="warn">
                              {tr(t.costs.externalFallbackBadge, {
                                amount: formatMoney(extVal, locale, false),
                              })}
                            </Badge>
                          ) : null}
                        </div>
                      )}

                      {labels.length > 0 ? (
                        <p className="text-[11px] text-[var(--muted)] leading-relaxed">
                          {labels.join(" · ")}
                        </p>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}

            {/* Pros & Cons row */}
            <tr>
              <td className="p-3.5 sm:p-4 text-xs font-medium text-[var(--muted)] sticky left-0 frosted z-10">
                Pros / Cons
              </td>
              {offers.map((o) => (
                <td key={o.id} className="p-4 align-top text-xs space-y-1.5 leading-relaxed">
                  {o.pros.map((p, idx) => (
                    <p key={`p${idx}`} className="text-[var(--ok)]">
                      + {p}
                    </p>
                  ))}
                  {o.cons.map((c, idx) => (
                    <p key={`c${idx}`} className="text-[var(--danger)]">
                      − {c}
                    </p>
                  ))}
                  {o.pros.length === 0 && o.cons.length === 0 ? (
                    <span className="text-[var(--muted)]">—</span>
                  ) : null}
                </td>
              ))}
            </tr>

            {/* Select action row */}
            <tr>
              <td className="p-3.5 sm:p-4 text-xs font-medium text-[var(--muted)] sticky left-0 frosted z-10">
                <span>{t.common.actions}</span>
              </td>
              {offers.map((o) => {
                const active = isActiveOffer(o);
                return (
                  <td key={o.id} className="p-4">
                    {o.status !== "rejected" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={active ? "primary" : "secondary"}
                        disabled={pending || o.status === "booked"}
                        onClick={() =>
                          startTransition(() =>
                            selectOfferAction(projectId, o.id, !o.isSelected),
                          )
                        }
                      >
                        {active ? <Check className="h-3.5 w-3.5" /> : null}
                        <span>
                          {active ? t.costs.selectedForBudget : t.costs.selectForBudget}
                        </span>
                      </Button>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}
