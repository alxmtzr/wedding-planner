"use client";

import { useState } from "react";
import { formatMoney } from "@/domain/money";
import type { Dictionary, Locale } from "@/i18n";

export function CostsTabsClient({
  initialTab = "expenses",
  contributionsTotalCents,
  locale,
  t,
  expensesView,
  contributionsView,
}: {
  initialTab?: "expenses" | "contributions";
  contributionsTotalCents: number;
  locale: Locale;
  t: Dictionary;
  expensesView: React.ReactNode;
  contributionsView: React.ReactNode;
}) {
  const [tab, setTab] = useState<"expenses" | "contributions">(initialTab);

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
          className={`pressable px-4 py-1.5 rounded-full cursor-pointer transition-all duration-200 ${
            tab === "expenses"
              ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          {t.costs.title}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "contributions"}
          data-testid="costs-tab-contributions"
          onClick={() => setTab("contributions")}
          className={`pressable px-4 py-1.5 rounded-full cursor-pointer inline-flex items-center gap-1.5 transition-all duration-200 ${
            tab === "contributions"
              ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          <span>{t.costs.contributionsTab}</span>
          {contributionsTotalCents > 0 ? (
            <span className="text-[11px] font-semibold text-[var(--ok)] tabular">
              −{formatMoney(contributionsTotalCents, locale, false)}
            </span>
          ) : null}
        </button>
      </div>

      {tab === "expenses" ? expensesView : contributionsView}
    </div>
  );
}
