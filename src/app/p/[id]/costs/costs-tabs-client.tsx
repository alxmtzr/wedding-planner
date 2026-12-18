"use client";

import { useState } from "react";
import { MotionTabPanel } from "@/components/motion-primitives";
import { SegmentedControl } from "@/components/segmented-control";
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
      <SegmentedControl<CostsTabKey>
        value={tab}
        onChange={setTab}
        ariaLabel={t.costs.title}
        options={[
          {
            key: "expenses",
            label: t.costs.tabShortCosts,
            testId: "costs-tab-expenses",
          },
          {
            key: "payments",
            label: t.costs.tabShortPayments,
            testId: "costs-tab-payments",
            badge:
              openCents > 0 ? (
                <span className="text-[11px] font-semibold text-[var(--warn)] tabular">
                  {formatMoney(openCents, locale, false)}
                </span>
              ) : null,
          },
          {
            key: "contributions",
            label: t.costs.tabShortGifts,
            testId: "costs-tab-contributions",
            badge:
              contributionsTotalCents > 0 ? (
                <span className="text-[11px] font-semibold text-[var(--ok)] tabular">
                  −{formatMoney(contributionsTotalCents, locale, false)}
                </span>
              ) : null,
          },
        ]}
      />

      <MotionTabPanel tabKey={tab}>
        {tab === "expenses"
          ? expensesView
          : tab === "payments"
            ? paymentsView
            : contributionsView}
      </MotionTabPanel>
    </div>
  );
}
