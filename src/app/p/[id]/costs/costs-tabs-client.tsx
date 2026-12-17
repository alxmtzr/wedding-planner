"use client";

import { useState } from "react";
import { formatMoney } from "@/domain/money";
import type { Dictionary, Locale } from "@/i18n";

export type CostsTabKey = "expenses" | "payments" | "contributions";

export function CostsTabsClient({
  initialTab = "expenses",
  openCents,
  contributionsTotalCents,
  locale,
  t,
  expensesView,
  paymentsView,
  contributionsView,
}: {
  initialTab?: CostsTabKey;
  openCents: number;
  contributionsTotalCents: number;
  locale: Locale;
  t: Dictionary;
  expensesView: React.ReactNode;
  paymentsView: React.ReactNode;
  contributionsView: React.ReactNode;
}) {
  const [tab, setTab] = useState<CostsTabKey>(initialTab);

  return (
    <div className="space-y-5 min-w-0">
      <div
        role="tablist"
        aria-label={t.costs.title}
        className="inline-flex flex-wrap rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-1 text-xs font-medium"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "expenses"}
          data-testid="costs-tab-expenses"
          onClick={() => setTab("expenses")}
          className={`pressable px-3.5 sm:px-4 py-1.5 rounded-full cursor-pointer transition-all duration-200 ${
            tab === "expenses"
              ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          {t.costs.tabShortCosts}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "payments"}
          data-testid="costs-tab-payments"
          onClick={() => setTab("payments")}
          className={`pressable px-3.5 sm:px-4 py-1.5 rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-all duration-200 ${
            tab === "payments"
              ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          <span>{t.costs.tabShortPayments}</span>
          {openCents > 0 ? (
            <span className="text-[11px] font-semibold text-[var(--warn)] tabular">
              {formatMoney(openCents, locale, false)}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "contributions"}
          data-testid="costs-tab-contributions"
          onClick={() => setTab("contributions")}
          className={`pressable px-3.5 sm:px-4 py-1.5 rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-all duration-200 ${
            tab === "contributions"
              ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          <span>{t.costs.tabShortGifts}</span>
          {contributionsTotalCents > 0 ? (
            <span className="text-[11px] font-semibold text-[var(--ok)] tabular">
              −{formatMoney(contributionsTotalCents, locale, false)}
            </span>
          ) : null}
        </button>
      </div>

      {tab === "expenses"
        ? expensesView
        : tab === "payments"
          ? paymentsView
          : contributionsView}
    </div>
  );
}
