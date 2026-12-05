import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Check, Star } from "lucide-react";
import { selectOfferAction } from "@/app/actions";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
import { buildComparison } from "@/domain/comparison";
import { formatMoney } from "@/domain/money";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProjectSnapshot } from "@/server/services/summary";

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

  const catNameById = new Map(snap.categories.map((c) => [c.id, c.name]));
  const table = buildComparison(
    compared.map((co) => ({ id: co.offer.id, totals: co.totals })),
    snap.categories.map((c) => c.id),
  );

  const backHref = categoryId ? `/p/${id}/costs/${categoryId}` : `/p/${id}/costs`;

  return (
    <div className="space-y-5">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--accent)] font-medium"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{categoryId ? (catNameById.get(categoryId) ?? t.costs.title) : t.costs.title}</span>
      </Link>

      <SectionHeader title={t.costs.comparisonTitle} />

      {compared.length < 2 ? (
        <Card className="p-8 text-center text-sm text-[var(--muted)]">
          {t.costs.comparisonEmpty}
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-sm border-collapse">
            <thead>
              <tr className="hairline-b bg-[var(--surface-subtle)]/50">
                <th className="text-left p-4 w-44 font-medium text-xs text-[var(--muted)] sticky left-0 bg-[var(--surface)]">
                  {t.costs.categoryBreakdown}
                </th>
                {compared.map((co) => {
                  const isCheapest = table.cheapestOfferIds.includes(co.offer.id);
                  const active = isActiveOffer(co.offer);
                  return (
                    <th key={co.offer.id} className="text-left p-4 align-top min-w-52">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/p/${id}/offers/${co.offer.id}`}
                            className="font-semibold text-base hover:text-[var(--accent)]"
                          >
                            {co.offer.vendorName}
                          </Link>
                          {isCheapest ? (
                            <Badge tone="ok">{t.costs.cheapestBadge}</Badge>
                          ) : null}
                          {active ? (
                            <Badge tone="accent">{t.costs.selectedBadge}</Badge>
                          ) : null}
                        </div>

                        <p className="text-xl font-semibold tabular">
                          {formatMoney(co.totals.totalCents, locale)}
                        </p>

                        <div className="text-xs font-normal text-[var(--muted)] tabular space-y-0.5">
                          {co.totals.perGuestCents !== null ? (
                            <p>
                              {formatMoney(co.totals.perGuestCents, locale)} ·{" "}
                              {tr(t.costs.perGuest, { count: co.totals.headcount })}
                            </p>
                          ) : null}
                          {table.differenceToCheapest[co.offer.id] > 0 ? (
                            <p className="text-[var(--warn)]">
                              +{formatMoney(table.differenceToCheapest[co.offer.id], locale)}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {co.offer.rating ? (
                            <span className="inline-flex items-center gap-0.5 text-xs text-[var(--warn)]">
                              <Star className="h-3.5 w-3.5 fill-current" />
                              {co.offer.rating}
                            </span>
                          ) : null}
                          {co.totals.overCapacity && co.offer.capacity ? (
                            <span className="inline-flex items-center gap-1 text-xs text-[var(--danger)]">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              max. {co.offer.capacity}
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
                  <td className="p-4 text-xs font-medium text-[var(--muted)] sticky left-0 bg-[var(--surface)]">
                    {catNameById.get(row.categoryId) ?? row.categoryId}
                  </td>
                  {compared.map((co) => {
                    const val = row.cells[co.offer.id];
                    const lowest = row.lowestOfferIds.includes(co.offer.id);
                    return (
                      <td
                        key={co.offer.id}
                        className={`p-4 tabular font-medium ${
                          lowest ? "text-[var(--ok)]" : ""
                        }`}
                      >
                        {val !== null ? formatMoney(val, locale) : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* Pros & Cons row */}
              <tr>
                <td className="p-4 text-xs font-medium text-[var(--muted)] sticky left-0 bg-[var(--surface)]">
                  Pros / Cons
                </td>
                {compared.map((co) => (
                  <td key={co.offer.id} className="p-4 align-top text-xs space-y-1.5">
                    {co.offer.pros.map((p, idx) => (
                      <p key={`p${idx}`} className="text-[var(--ok)]">
                        + {p}
                      </p>
                    ))}
                    {co.offer.cons.map((c, idx) => (
                      <p key={`c${idx}`} className="text-[var(--danger)]">
                        − {c}
                      </p>
                    ))}
                    {co.offer.pros.length === 0 && co.offer.cons.length === 0 ? (
                      <span className="text-[var(--muted)]">—</span>
                    ) : null}
                  </td>
                ))}
              </tr>

              {/* Select action row */}
              <tr>
                <td className="p-4 text-xs font-medium text-[var(--muted)] sticky left-0 bg-[var(--surface)]">
                  {t.common.actions}
                </td>
                {compared.map((co) => {
                  const active = isActiveOffer(co.offer);
                  return (
                    <td key={co.offer.id} className="p-4">
                      {co.offer.status !== "rejected" ? (
                        <form
                          action={selectOfferAction.bind(
                            null,
                            id,
                            co.offer.id,
                            !co.offer.isSelected,
                          )}
                        >
                          <Button
                            type="submit"
                            size="sm"
                            variant={active ? "primary" : "secondary"}
                            disabled={co.offer.status === "booked"}
                          >
                            {active ? <Check className="h-3.5 w-3.5" /> : null}
                            <span>
                              {active
                                ? t.costs.selectedForBudget
                                : t.costs.selectForBudget}
                            </span>
                          </Button>
                        </form>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
