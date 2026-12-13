"use client";

import Link from "next/link";
import { UserCheck, Users } from "lucide-react";
import { useTransition } from "react";
import { switchHeadcountModeAction } from "@/app/actions";
import { InfoPopover } from "@/components/info-popover";
import { Card } from "@/components/ui";
import type { HeadcountMode } from "@/domain/types";
import { tr, type Dictionary } from "@/i18n";

export function HeadcountModeBanner({
  projectId,
  headcountMode,
  expectedCount,
  confirmedCount,
  hasOfferOverride = false,
  inline = false,
  t,
}: {
  projectId: string;
  headcountMode: HeadcountMode;
  expectedCount: number;
  confirmedCount: number;
  hasOfferOverride?: boolean;
  inline?: boolean;
  t: Dictionary;
}) {
  const [pending, startTransition] = useTransition();

  if (hasOfferOverride) return null;

  const selectMode = (next: HeadcountMode) => {
    if (next === headcountMode) return;
    startTransition(() => switchHeadcountModeAction(projectId, next));
  };

  const inner = (
    <>
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--muted)] min-w-0">
        <Users className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
        <span className="truncate text-[var(--foreground)]/85">
          {t.costs.headcountBarLabel}
        </span>
        <InfoPopover
          title={t.help.headcountBasisTitle}
          text={t.help.headcountBasis}
        />
        {expectedCount === 0 ? (
          <Link
            href={`/p/${projectId}/guests`}
            className="text-[var(--accent)] hover:underline truncate"
          >
            ({t.costs.headcountEmptyHint})
          </Link>
        ) : null}
      </div>

      <div
        role="group"
        aria-label={t.costs.headcountBarLabel}
        className="inline-flex flex-wrap rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-xs font-medium"
      >
        <button
          type="button"
          data-testid="hc-mode-expected"
          disabled={pending}
          onClick={() => selectMode("guest_list")}
          className={`pressable px-3 py-1 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-all duration-200 ${
            headcountMode !== "confirmed_only"
              ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          <span>{tr(t.costs.headcountModeExpected, { count: expectedCount })}</span>
        </button>
        <button
          type="button"
          data-testid="hc-mode-confirmed"
          disabled={pending}
          onClick={() => selectMode("confirmed_only")}
          className={`pressable px-3 py-1 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-all duration-200 ${
            headcountMode === "confirmed_only"
              ? "bg-[var(--ok)] text-white shadow-xs font-semibold"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          <UserCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{tr(t.costs.headcountModeConfirmed, { count: confirmedCount })}</span>
        </button>
      </div>
    </>
  );

  if (inline) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3.5 hairline-t w-full">
        {inner}
      </div>
    );
  }

  return (
    <Card className="px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2.5">
      {inner}
    </Card>
  );
}
