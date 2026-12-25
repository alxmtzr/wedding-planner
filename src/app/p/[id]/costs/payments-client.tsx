"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CreditCard, Scale } from "lucide-react";
import { useTransition } from "react";
import {
  deletePaymentAction,
  quickPayOfferAction,
  toggleCostItemPaidAction,
  togglePaymentPaidAction,
  updatePaymentPayerAction,
} from "@/app/actions";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import { Badge, Card } from "@/components/ui";
import { formatShortDate } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import type { SettlementSummary } from "@/domain/settlement";
import type { Payer } from "@/domain/types";
import { tr, type Dictionary, type Locale } from "@/i18n";

export interface PaymentHubRow {
  id: string;
  source: "payment" | "cost_item";
  offerId: string;
  vendorName: string;
  categoryName: string;
  label: string;
  amountCents: number;
  paidBy: Payer;
  dueDate: string | null;
  paidAt: string | null;
}

export interface UnpaidOfferBalanceView {
  offerId: string;
  vendorName: string;
  categoryName: string;
  isBooked: boolean;
  totalCents: number;
  paidCents: number;
  remainingCents: number;
}

const PAYER_ORDER: readonly Payer[] = ["bride", "groom", "shared"];

export function PaymentsClient({
  projectId,
  brideLabel,
  groomLabel,
  settlement,
  openCents,
  payments,
  unpaidOffers,
  locale,
  t,
}: {
  projectId: string;
  brideLabel: string;
  groomLabel: string;
  settlement: SettlementSummary;
  openCents: number;
  payments: PaymentHubRow[];
  unpaidOffers: UnpaidOfferBalanceView[];
  locale: Locale;
  t: Dictionary;
}) {
  const [pending, startTransition] = useTransition();

  const payerName = (payer: Payer): string => {
    if (payer === "bride") return brideLabel;
    if (payer === "groom") return groomLabel;
    return t.costs.payers.shared;
  };

  const unpaidItems = payments.filter((p) => !p.paidAt);
  const paidRows = payments.filter((p) => Boolean(p.paidAt));

  const settlementHeadline =
    settlement.debtor && settlement.creditor && settlement.settlementCents > 0
      ? tr(t.costs.settlementOwes, {
          debtor: payerName(settlement.debtor),
          creditor: payerName(settlement.creditor),
          amount: formatMoney(settlement.settlementCents, locale),
        })
      : t.costs.settlementBalanced;

  const markRowPaid = (row: PaymentHubRow, payer: Payer) => {
    startTransition(() => {
      if (row.source === "cost_item") {
        return toggleCostItemPaidAction(projectId, row.id, true, payer);
      }
      return togglePaymentPaidAction(projectId, row.id, true, payer);
    });
  };

  const changeRowPayer = (row: PaymentHubRow, payer: Payer) => {
    startTransition(() => {
      if (row.source === "cost_item") {
        return toggleCostItemPaidAction(projectId, row.id, true, payer);
      }
      return updatePaymentPayerAction(projectId, row.id, payer);
    });
  };

  return (
    <section className="space-y-5 min-w-0">
      {/* Settlement Summary Hero Card */}
      <Card
        data-testid="settlement-summary-card"
        className="p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-[var(--muted)] inline-flex items-center gap-1.5">
              <Scale className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
              <span>{t.costs.paymentsHubTitle}</span>
            </p>
            <p
              data-testid="settlement-headline"
              className={`text-xl sm:text-2xl font-semibold tracking-tight tabular ${
                settlement.settlementCents === 0 ? "text-[var(--ok)]" : ""
              }`}
            >
              {settlement.settlementCents === 0 ? (
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>{settlementHeadline}</span>
                </span>
              ) : (
                settlementHeadline
              )}
            </p>
          </div>

          <Badge tone={openCents > 0 ? "warn" : "ok"} className="shrink-0">
            {t.dashboard.open}: {formatMoney(openCents, locale, false)}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-3 hairline-t">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--muted)] truncate">
              {brideLabel}
            </p>
            <p
              data-testid="paid-by-bride-total"
              className="text-sm sm:text-base font-semibold tabular mt-0.5 truncate"
            >
              {formatMoney(settlement.bridePaidCents, locale, false)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--muted)] truncate">
              {groomLabel}
            </p>
            <p
              data-testid="paid-by-groom-total"
              className="text-sm sm:text-base font-semibold tabular mt-0.5 truncate"
            >
              {formatMoney(settlement.groomPaidCents, locale, false)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--muted)] truncate">
              {t.costs.payers.shared}
            </p>
            <p
              data-testid="paid-by-shared-total"
              className="text-sm sm:text-base font-semibold tabular mt-0.5 truncate"
            >
              {formatMoney(settlement.sharedPaidCents, locale, false)}
            </p>
          </div>
        </div>
      </Card>

      {/* Still to pay: unpaid scheduled payments + unpaid active cost items + open offer balances */}
      {(unpaidItems.length > 0 || unpaidOffers.length > 0 || paidRows.length === 0) ? (
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] px-1">
          {t.costs.stillToPayTitle}
        </h3>

        {unpaidItems.length === 0 && unpaidOffers.length === 0 ? (
          <Card className="p-6 text-center text-xs text-[var(--muted)]">
            {t.costs.stillToPayEmpty}
          </Card>
        ) : (
          <Card className="overflow-hidden divide-y divide-[var(--separator)]">
            <AnimatePresence initial={false}>
            {unpaidItems.map((pm) => {
              const rowBody = (
                <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 min-w-0">
                  <div className="min-w-0 flex-1 basis-48">
                    <Link
                      href={`/p/${projectId}/offers/${pm.offerId}`}
                      className="text-sm font-medium hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1 min-w-0"
                    >
                      <span className="truncate">
                        {pm.vendorName}: {pm.label}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0 opacity-65" />
                    </Link>
                    <p className="text-xs text-[var(--muted)] mt-0.5">
                      {pm.categoryName}
                      {pm.dueDate ? ` · ${formatShortDate(pm.dueDate, locale)}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 ml-auto">
                    <span className="text-sm font-semibold tabular">
                      {formatMoney(pm.amountCents, locale)}
                    </span>
                    <div className="inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-[11px] font-medium">
                      {PAYER_ORDER.map((payer) => (
                        <button
                          key={payer}
                          type="button"
                          data-testid={`pay-${pm.source}-${pm.id}-${payer}`}
                          disabled={pending}
                          onClick={() => markRowPaid(pm, payer)}
                          className="pressable px-2.5 py-1 rounded-full hover:bg-[var(--surface-solid)] hover:shadow-xs cursor-pointer transition-all"
                          title={`${t.costs.markPaid} (${payerName(payer)})`}
                        >
                          {payerName(payer)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );

              return (
                <m.div
                  key={`${pm.source}-${pm.id}`}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  {pm.source === "payment" ? (
                    <SwipeToDelete
                      deleteLabel={t.common.delete}
                      ariaLabel={`${t.common.delete} ${pm.label}`}
                      disabled={pending}
                      onDelete={() =>
                        startTransition(() => deletePaymentAction(projectId, pm.id))
                      }
                    >
                      {rowBody}
                    </SwipeToDelete>
                  ) : (
                    rowBody
                  )}
                </m.div>
              );
            })}
            </AnimatePresence>

            {unpaidOffers.map((uo) => (
              <div
                key={uo.offerId}
                data-testid={`unpaid-offer-${uo.offerId}`}
                className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 min-w-0"
              >
                <div className="min-w-0 flex-1 basis-48">
                  <Link
                    href={`/p/${projectId}/offers/${uo.offerId}`}
                    className="text-sm font-medium hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1 min-w-0"
                  >
                    <span className="truncate">{uo.vendorName}</span>
                    <ArrowRight className="h-3 w-3 shrink-0 opacity-65" />
                  </Link>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {uo.categoryName} · {t.costs.remainingOfferBalance}
                    {uo.paidCents > 0
                      ? ` (${t.dashboard.paid}: ${formatMoney(uo.paidCents, locale, false)})`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  <span className="text-sm font-semibold tabular">
                    {formatMoney(uo.remainingCents, locale)}
                  </span>
                  <div
                    role="group"
                    aria-label={`${t.costs.markBalancePaid} ${uo.vendorName}`}
                    className="inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-[11px] font-medium"
                  >
                    {PAYER_ORDER.map((payer) => (
                      <button
                        key={payer}
                        type="button"
                        data-testid={`quick-pay-${uo.offerId}-${payer}`}
                        disabled={pending}
                        onClick={() =>
                          startTransition(() =>
                            quickPayOfferAction(
                              projectId,
                              uo.offerId,
                              t.costs.finalBalanceLabel,
                              uo.remainingCents,
                              payer,
                            ),
                          )
                        }
                        className="pressable px-2.5 py-1 rounded-full hover:bg-[var(--ok)] hover:text-white cursor-pointer transition-all"
                        title={`${t.costs.markBalancePaid} (${payerName(payer)})`}
                      >
                        {payerName(payer)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
      ) : null}

      {/* Paid history with 1-tap payer switcher */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] px-1 inline-flex items-center gap-1.5">
          <CreditCard className="h-3.5 w-3.5" />
          <span>
            {t.costs.paidHistoryTitle} ({paidRows.length})
          </span>
        </h3>

        {paidRows.length === 0 ? (
          <Card className="p-6 text-center text-xs text-[var(--muted)]">
            {t.costs.paidHistoryEmpty}
          </Card>
        ) : (
          <Card className="overflow-hidden divide-y divide-[var(--separator)]">
            {paidRows.map((pm) => {
              const rowBody = (
                <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 min-w-0 hover:bg-[var(--surface-subtle)]/45 transition-colors">
                  <div className="min-w-0 flex-1 basis-48">
                    <Link
                      href={`/p/${projectId}/offers/${pm.offerId}`}
                      className="text-sm font-medium hover:text-[var(--accent)] transition-colors block truncate"
                    >
                      {pm.vendorName}: {pm.label}
                    </Link>
                    <p className="text-xs text-[var(--muted)] mt-0.5">
                      {pm.categoryName} ·{" "}
                      {tr(t.costs.paidOn, {
                        date: pm.paidAt ? formatShortDate(pm.paidAt, locale, true) : "",
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 ml-auto">
                    <div className="inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-[11px] font-medium">
                      {PAYER_ORDER.map((payer) => {
                        const active = pm.paidBy === payer;
                        return (
                          <button
                            key={payer}
                            type="button"
                            disabled={pending}
                            onClick={() => {
                              if (!active) changeRowPayer(pm, payer);
                            }}
                            className={`pressable px-2.5 py-1 rounded-full cursor-pointer transition-all ${
                              active
                                ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
                                : "text-[var(--muted)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            {payerName(payer)}
                          </button>
                        );
                      })}
                    </div>

                    <span className="text-sm font-semibold tabular text-[var(--ok)]">
                      {formatMoney(pm.amountCents, locale)}
                    </span>
                  </div>
                </div>
              );

              if (pm.source === "payment") {
                return (
                  <SwipeToDelete
                    key={`${pm.source}-${pm.id}`}
                    deleteLabel={t.common.delete}
                    ariaLabel={`${t.common.delete} ${pm.label}`}
                    disabled={pending}
                    onDelete={() =>
                      startTransition(() => deletePaymentAction(projectId, pm.id))
                    }
                  >
                    {rowBody}
                  </SwipeToDelete>
                );
              }
              return <div key={`${pm.source}-${pm.id}`}>{rowBody}</div>;
            })}
          </Card>
        )}
      </div>
    </section>
  );
}
