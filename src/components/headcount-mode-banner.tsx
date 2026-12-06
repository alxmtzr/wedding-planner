"use client";

import { AlertTriangle, Users } from "lucide-react";
import { useTransition } from "react";
import { switchHeadcountModeAction } from "@/app/actions";
import { Button, Card } from "@/components/ui";
import type { HeadcountMode } from "@/domain/types";
import { tr, type Dictionary } from "@/i18n";

export function HeadcountModeBanner({
  projectId,
  headcountMode,
  plannedCount,
  guestListCount,
  hasOfferOverride = false,
  t,
}: {
  projectId: string;
  headcountMode: HeadcountMode;
  plannedCount: number;
  guestListCount: number;
  hasOfferOverride?: boolean;
  t: Dictionary;
}) {
  const [pending, startTransition] = useTransition();

  if (
    headcountMode !== "planned" ||
    hasOfferOverride ||
    guestListCount <= 0 ||
    guestListCount === plannedCount
  ) {
    return null;
  }

  return (
    <Card className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 border-[var(--warn)]/35 bg-[var(--warn)]/8">
      <div className="flex items-start gap-2.5 text-xs text-[var(--foreground)] min-w-0 flex-1 basis-56">
        <AlertTriangle className="h-4 w-4 text-[var(--warn)] shrink-0 mt-0.5" />
        <span className="leading-relaxed break-words">
          {tr(t.costs.headcountMismatchBanner, {
            planned: plannedCount,
            actual: guestListCount,
          })}
        </span>
      </div>
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(() => switchHeadcountModeAction(projectId, "guest_list"))
        }
      >
        <Users className="h-3.5 w-3.5" />
        <span>{tr(t.costs.useGuestListNow, { count: guestListCount })}</span>
      </Button>
    </Card>
  );
}
