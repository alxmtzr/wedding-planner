import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Scale,
} from "lucide-react";
import { DashboardTaskRow } from "@/components/dashboard-task-toggle";
import { MotionRing } from "@/components/motion-primitives";
import { Badge, Card, SectionHeader } from "@/components/ui";
import { formatShortDate } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProjectSnapshot } from "@/server/services/summary";

export const dynamic = "force-dynamic";

export default async function ProjectDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const snap = getProjectSnapshot(getDb(), id);
  if (!snap) notFound();

  const { locale, t } = await getServerI18n();
  const { project, budget, guestSummary, settlement } = snap;
  const couple = [project.partner1, project.partner2].filter(Boolean).join(" & ");
  const brideLabel = project.partner1.trim() || t.costs.payers.bride;
  const groomLabel = project.partner2.trim() || t.costs.payers.groom;

  const hasContributions = budget.contributionsCents > 0;
  const effectivePlanned = hasContributions
    ? budget.netPlannedCents
    : budget.plannedCents;
  const budgetRatio =
    budget.totalBudgetCents && budget.totalBudgetCents > 0
      ? Math.max(0, Math.min(1, effectivePlanned / budget.totalBudgetCents))
      : 0;
  const ringCircumference = 2 * Math.PI * 36;
  const ringOffset = ringCircumference * (1 - budgetRatio);
  const ringStroke =
    budget.state === "over"
      ? "var(--danger)"
      : budget.state === "warning"
        ? "var(--warn)"
        : "var(--accent)";

  const totalInvited =
    guestSummary.rsvp.yes + guestSummary.rsvp.pending + guestSummary.rsvp.no;
  const yesPct = totalInvited > 0 ? (guestSummary.rsvp.yes / totalInvited) * 100 : 0;
  const pendingPct =
    totalInvited > 0 ? (guestSummary.rsvp.pending / totalInvited) * 100 : 0;

  const catNameById = new Map(snap.categories.map((c) => [c.id, c.name]));

  const countdownLabel =
    snap.countdownDays === null
      ? t.dashboard.dateNotSet
      : snap.countdownDays === 0
        ? t.projects.todayWedding
        : snap.countdownDays > 0
          ? tr(t.projects.daysLeft, { days: snap.countdownDays })
          : tr(t.projects.daysAgo, { days: Math.abs(snap.countdownDays) });

  const headerSubtitle = [
    project.weddingDate ? formatShortDate(project.weddingDate, locale, true) : null,
    project.venueCity || null,
    countdownLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  const hasSettlement =
    Boolean(settlement.debtor && settlement.creditor) && settlement.settlementCents > 0;

  return (
    <div className="space-y-4 min-w-0">
      <SectionHeader title={couple || project.name} subtitle={headerSubtitle} />

      {/* 1. Trade-Republic-Style Hero Budget Card */}
      <Card interactive className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <Link
              href={`/p/${id}/costs`}
              className="block text-xs font-medium text-[var(--muted)] truncate hover:text-[var(--foreground)]"
            >
              {t.dashboard.budgetTitle}
            </Link>
            <Link href={`/p/${id}/costs`} className="block space-y-2 min-w-0">
              <p className="text-[34px] sm:text-[38px] leading-none font-semibold tracking-[-0.032em] tabular truncate">
                {formatMoney(effectivePlanned, locale, false)}
              </p>
              <div className="text-xs text-[var(--muted)] space-y-0.5 tabular">
                {hasContributions ? (
                  <p className="truncate text-[var(--ok)] font-medium">
                    {tr(t.dashboard.contributionsIncludedHint, {
                      amount: formatMoney(budget.contributionsCents, locale, false),
                    })}
                  </p>
                ) : null}
                <p className="truncate">
                  {budget.bookedCents > 0 ? (
                    <>
                      {t.dashboard.booked}: {formatMoney(budget.bookedCents, locale, false)} ·{" "}
                    </>
                  ) : null}
                  {t.dashboard.paid}:{" "}
                  <span className="text-[var(--ok)] font-medium">
                    {formatMoney(budget.paidCents, locale, false)}
                  </span>
                </p>
              </div>
              {budget.remainingCents !== null ? (
                <Badge tone={budget.remainingCents < 0 ? "danger" : "ok"}>
                  {budget.remainingCents < 0
                    ? `${t.dashboard.overBudget}: ${formatMoney(Math.abs(budget.remainingCents), locale, false)}`
                    : `${t.dashboard.remaining}: ${formatMoney(budget.remainingCents, locale, false)}`}
                </Badge>
              ) : (
                <span className="text-[11px] text-[var(--muted)] block truncate">
                  {t.dashboard.noBudgetSet}
                </span>
              )}
            </Link>
          </div>

          {budget.totalBudgetCents && budget.totalBudgetCents > 0 ? (
            <Link
              href={`/p/${id}/costs`}
              className="relative shrink-0 h-22 w-22 sm:h-24 sm:w-24 flex items-center justify-center"
            >
              <svg className="h-full w-full -rotate-90" viewBox="0 0 88 88">
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke="var(--surface-subtle)"
                  strokeWidth="8.5"
                />
                <MotionRing
                  circumference={ringCircumference}
                  offset={ringOffset}
                  stroke={ringStroke}
                />
              </svg>
              <span className="absolute text-xs font-semibold tabular">
                {Math.round((effectivePlanned / budget.totalBudgetCents) * 100)}%
              </span>
            </Link>
          ) : null}
        </div>

        {hasSettlement || snap.upcomingPayments.length > 0 ? (
          <div className="pt-3 hairline-t space-y-2">
            {hasSettlement && settlement.debtor && settlement.creditor ? (
              <Link
                href={`/p/${id}/costs?tab=payments`}
                className="flex items-center justify-between gap-2 text-xs font-medium hover:opacity-75 transition-opacity"
              >
                <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                  <Scale className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {tr(t.dashboard.settlementBadge, {
                      debtor: settlement.debtor === "bride" ? brideLabel : groomLabel,
                      creditor: settlement.creditor === "bride" ? brideLabel : groomLabel,
                      amount: formatMoney(settlement.settlementCents, locale, false),
                    })}
                  </span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
              </Link>
            ) : null}

            {snap.upcomingPayments.slice(0, 2).map((pm) => (
              <Link
                key={pm.id}
                href={`/p/${id}/offers/${pm.offerId}`}
                className="flex items-center justify-between gap-2 text-xs hover:opacity-75 transition-opacity"
              >
                <span className="truncate text-[var(--muted)]">
                  {pm.vendorName}: {pm.label} ·{" "}
                  {pm.dueDate ? formatShortDate(pm.dueDate, locale) : ""}
                </span>
                <span className="font-semibold tabular shrink-0">
                  {formatMoney(pm.amountCents, locale)}
                </span>
              </Link>
            ))}
          </div>
        ) : null}
      </Card>

      {budget.overlaps.length > 0 ? (
        <Card className="p-3.5 flex items-center gap-2.5 text-xs text-[var(--warn)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span className="break-words min-w-0">
            {tr(t.dashboard.overlapWarning, {
              categories: budget.overlaps
                .map((o) => catNameById.get(o.categoryId) ?? o.categoryId)
                .join(", "),
            })}
          </span>
        </Card>
      ) : null}

      {/* 2 & 3. Compact Guests + Actionable Tasks Bento */}
      <div className="stagger-children grid gap-4 md:grid-cols-2">
        <Card interactive className="p-5 flex flex-col justify-between gap-3.5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--muted)]">
            <Link href={`/p/${id}/guests`} className="truncate hover:text-[var(--foreground)]">
              {t.dashboard.guestsTitle}
            </Link>
            <Link
              href={`/p/${id}/guests`}
              className="text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)] inline-flex items-center gap-1"
            >
              <span>{guestSummary.rsvp.yes} {t.dashboard.confirmed}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <Link href={`/p/${id}/guests`} className="block space-y-2.5">
            <div>
              <p className="text-[32px] leading-none font-semibold tracking-[-0.025em] tabular">
                {guestSummary.expected}
              </p>
              <p className="text-xs text-[var(--muted)] mt-1.5">
                {guestSummary.rsvp.pending} {t.dashboard.pending} ·{" "}
                {guestSummary.rsvp.no} {t.dashboard.declined}
                {guestSummary.expected > 0
                  ? ` · ${tr(t.guests.brideSideCount, { count: guestSummary.expectedBySide.bride })} · ${tr(t.guests.groomSideCount, { count: guestSummary.expectedBySide.groom })}`
                  : ""}
              </p>
            </div>
            {totalInvited > 0 ? (
              <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden flex">
                <div
                  className="h-full bg-[var(--ok)] transition-all duration-500"
                  style={{ width: `${yesPct}%` }}
                />
                <div
                  className="h-full bg-[var(--warn)]/75 transition-all duration-500"
                  style={{ width: `${pendingPct}%` }}
                />
              </div>
            ) : null}
          </Link>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-medium text-[var(--muted)] truncate">
              {t.dashboard.upcomingTasks}
            </h2>
            <Link
              href={`/p/${id}/tasks`}
              className="pressable group text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)] inline-flex items-center gap-1 shrink-0"
            >
              <span>
                {tr(t.dashboard.openTasksCount, {
                  open: snap.openTaskCount,
                  done: snap.doneTaskCount,
                })}
              </span>
              <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>

          {snap.upcomingTasks.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-2 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--ok)] shrink-0" />
              <span>
                {snap.openTaskCount === 0
                  ? t.dashboard.allTasksDone
                  : t.dashboard.noUpcomingTasks}
              </span>
            </p>
          ) : (
            <div className="divide-y divide-[var(--separator)]">
              {snap.upcomingTasks.slice(0, 3).map((tk) => (
                <DashboardTaskRow
                  key={tk.id}
                  projectId={id}
                  taskId={tk.id}
                  title={tk.title}
                  dueLabel={formatShortDate(tk.due, locale)}
                  overdue={tk.overdue}
                />
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
