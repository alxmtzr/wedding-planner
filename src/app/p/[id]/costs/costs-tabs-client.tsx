"use client";

import * as m from "motion/react-m";
import { useRef, useState } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import { formatMoney } from "@/domain/money";
import type { Dictionary, Locale } from "@/i18n";

export type CostsTabKey = "expenses" | "payments" | "contributions";

const TAB_ORDER: readonly CostsTabKey[] = ["expenses", "payments", "contributions"];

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
  const [direction, setDirection] = useState<1 | -1>(1);
  const touchStartRef = useRef<{ x: number; y: number; inCarousel: boolean } | null>(null);

  const selectTab = (next: CostsTabKey) => {
    const prevIdx = TAB_ORDER.indexOf(tab);
    const nextIdx = TAB_ORDER.indexOf(next);
    setDirection(nextIdx >= prevIdx ? 1 : -1);
    setTab(next);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement | null;
    const inCarousel = Boolean(target?.closest(".snap-carousel"));
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, inCarousel };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.inCarousel) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    const idx = TAB_ORDER.indexOf(tab);
    if (dx < 0 && idx < TAB_ORDER.length - 1) {
      selectTab(TAB_ORDER[idx + 1]!);
    } else if (dx > 0 && idx > 0) {
      selectTab(TAB_ORDER[idx - 1]!);
    }
  };

  return (
    <div className="space-y-4 min-w-0">
      <SegmentedControl<CostsTabKey>
        value={tab}
        onChange={selectTab}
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

      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="min-w-0">
        <m.div
          key={tab}
          initial={{ opacity: 0, x: direction * 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {tab === "expenses"
            ? expensesView
            : tab === "payments"
              ? paymentsView
              : contributionsView}
        </m.div>
      </div>
    </div>
  );
}
