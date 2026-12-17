import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  MapPin,
  Users,
} from "lucide-react";
import { InfoPopover } from "@/components/info-popover";
import { Badge, Card, SectionHeader } from "@/components/ui";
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

  return (
    <div className="space-y-6 min-w-0">
      <SectionHeader
        title={couple || project.name}
        subtitle={
          [project.weddingDate, project.venueCity].filter(Boolean).join(" · ") ||
          t.dashboard.dateNotSet
        }
      />

      {/* Top Bento KPI Cards */}
      <div className="stagger-children grid gap-4 md:grid-cols-3">
        {/* Countdown Card */}
        <Link href={`/p/${id}/settings`} className="block min-w-0">
          <Card interactive className="p-5 h-full flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--muted)]">
              <span>{t.dashboard.countdownTitle}</span>
              <span className="h-7 w-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
                <Calendar className="h-3.5 w-3.5" />
              </span>
            </div>
            <div>
              {snap.countdownDays !== null ? (
                <>
                  <p className="text-[42px] leading-none font-semibold tracking-[-0.03em] tabular">
                    {Math.max(0, snap.countdownDays)}
                  </p>
                  <p className="text-xs text-[var(--muted)] mt-1.5">
                    {snap.countdownDays === 0
                      ? t.projects.todayWedding
                      : t.dashboard.daysRemaining}
                  </p>
                </>
              ) : (
                <p className="text-sm text-[var(--muted)]">{t.dashboard.dateNotSet}</p>
              )}
            </div>
            {project.venueCity ? (
              <p className="text-xs text-[var(--muted)] inline-flex items-center gap-1.5 truncate">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span className="truncate">{project.venueCity}</span>
              </p>
            ) : (
              <span className="h-4" />
            )}
          </Card>
        </Link>

        {/* Budget Ring Card */}
        <Card interactive className="p-5 h-full flex items-center justify-between gap-3">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
              <Link href={`/p/${id}/costs`} className="truncate hover:text-[var(--accent)]">
                {t.dashboard.budgetTitle}
              </Link>
              <InfoPopover
                title={t.help.budgetOverviewTitle}
                text={t.help.budgetOverview}
              />
            </div>
            <Link href={`/p/${id}/costs`} className="block space-y-2 min-w-0">
              <p className="text-[26px] leading-tight font-semibold tracking-[-0.024em] tabular truncate">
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
                  {t.dashboard.booked}: {formatMoney(budget.bookedCents, locale, false)}
                </p>
                <p className="truncate">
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
              className="relative shrink-0 h-21 w-21 sm:h-23 sm:w-23 flex items-center justify-center"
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
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke={ringStroke}
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  style={{ transition: "stroke-dashoffset 700ms var(--ease-spring)" }}
                />
              </svg>
              <span className="absolute text-xs font-semibold tabular">
                {Math.round((effectivePlanned / budget.totalBudgetCents) * 100)}%
              </span>
            </Link>
          ) : null}
        </Card>

        {/* Guests Summary Card */}
        <Card interactive className="p-5 h-full flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--muted)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <Link href={`/p/${id}/guests`} className="truncate hover:text-[var(--accent)]">
                {t.dashboard.guestsTitle}
              </Link>
              <InfoPopover
                title={t.help.headcountBasisTitle}
                text={t.help.headcountBasis}
              />
            </div>
            <span className="h-7 w-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>
          <Link href={`/p/${id}/guests`} className="block space-y-3">
            <div>
              <p className="text-[34px] leading-none font-semibold tracking-[-0.025em] tabular">
                {guestSummary.expected}
              </p>
              <p className="text-xs text-[var(--muted)] mt-1.5">
                {guestSummary.rsvp.yes} {t.dashboard.confirmed} ·{" "}
                {guestSummary.rsvp.pending} {t.dashboard.pending} ·{" "}
                {guestSummary.rsvp.no} {t.dashboard.declined}
              </p>
              {guestSummary.expected > 0 ? (
                <p className="text-[11px] text-[var(--muted)] mt-1 tabular">
                  {tr(t.guests.brideSideCount, { count: guestSummary.expectedBySide.bride })} ·{" "}
                  {tr(t.guests.groomSideCount, { count: guestSummary.expectedBySide.groom })}
                  {guestSummary.expectedBySide.both > 0
                    ? ` · ${tr(t.guests.bothSideCount, { count: guestSummary.expectedBySide.both })}`
                    : ""}
                </p>
              ) : null}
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
            <p className="text-[11px] text-[var(--muted)] break-words">
              {tr(t.dashboard.headcountBasis, {
                count: snap.projectHeadcountTotal,
                mode:
                  project.headcountMode === "confirmed_only"
                    ? t.dashboard.modeConfirmedOnly
                    : t.dashboard.modeGuestList,
              })}
            </p>
          </Link>
        </Card>
      </div>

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

      {/* Upcoming Tasks & Upcoming Payments */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2.5 min-w-0">
              <span className="h-7 w-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
                <Clock className="h-3.5 w-3.5" />
              </span>
              <h2 className="text-sm font-semibold tracking-tight truncate">
                {t.dashboard.upcomingTasks}
              </h2>
            </div>
            <Link
              href={`/p/${id}/tasks`}
              className="pressable group text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1 hover:underline shrink-0"
            >
              <span>
                {tr(t.dashboard.openTasksCount, {
                  open: snap.openTaskCount,
                  done: snap.doneTaskCount,
                })}
              </span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>

          {snap.upcomingTasks.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-3 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--ok)] shrink-0" />
              <span>
                {snap.openTaskCount === 0
                  ? t.dashboard.allTasksDone
                  : t.dashboard.noUpcomingTasks}
              </span>
            </p>
          ) : (
            <div className="divide-y divide-[var(--separator)]">
              {snap.upcomingTasks.map((tk) => (
                <Link
                  key={tk.id}
                  href={`/p/${id}/tasks`}
                  className="pressable py-2.5 px-1.5 -mx-1.5 rounded-xl flex items-center justify-between gap-2 hover:bg-[var(--surface-subtle)]/70 min-w-0"
                >
                  <span className="text-sm truncate min-w-0">{tk.title}</span>
                  <Badge tone={tk.overdue ? "danger" : "warn"} className="shrink-0">
                    {tk.due}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2.5">
              <span className="h-7 w-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
                <CreditCard className="h-3.5 w-3.5" />
              </span>
              <h2 className="text-sm font-semibold tracking-tight">
                {t.dashboard.upcomingPayments}
              </h2>
            </div>
            {settlement.debtor && settlement.creditor && settlement.settlementCents > 0 ? (
              <Link
                href={`/p/${id}/costs?tab=payments`}
                className="text-xs font-medium text-[var(--accent)] hover:underline truncate"
              >
                {tr(t.dashboard.settlementBadge, {
                  debtor: settlement.debtor === "bride" ? brideLabel : groomLabel,
                  creditor: settlement.creditor === "bride" ? brideLabel : groomLabel,
                  amount: formatMoney(settlement.settlementCents, locale, false),
                })}
              </Link>
            ) : null}
          </div>

          {snap.upcomingPayments.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-3">
              {t.dashboard.noUpcomingPayments}
            </p>
          ) : (
            <div className="divide-y divide-[var(--separator)]">
              {snap.upcomingPayments.map((pm) => (
                <Link
                  key={pm.id}
                  href={`/p/${id}/offers/${pm.offerId}`}
                  className="pressable py-2.5 px-1.5 -mx-1.5 rounded-xl flex items-center justify-between gap-2 hover:bg-[var(--surface-subtle)]/70 min-w-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {pm.vendorName}: {pm.label}
                    </p>
                    <p className="text-xs text-[var(--muted)]">{pm.dueDate}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {pm.overdue ? (
                      <Badge tone="danger">{t.dashboard.overdue}</Badge>
                    ) : null}
                    <span className="text-sm font-semibold tabular">
                      {formatMoney(pm.amountCents, locale)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Audit Log / Recent Activity Feed — calm, human-readable & progressively disclosed */}
      {snap.auditFeed.length > 0 ? (
        <Card className="p-5 space-y-3">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-7 w-7 rounded-xl bg-[var(--surface-subtle)] text-[var(--muted)] inline-flex items-center justify-center shrink-0">
              <History className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-sm font-semibold tracking-tight">
              {t.dashboard.recentActivity}
            </h2>
          </div>

          <div className="divide-y divide-[var(--separator)]">
            {snap.auditFeed.slice(0, 3).map((entry) => {
              const verb = t.dashboard.auditActions[entry.action] ?? entry.action;
              return (
                <div
                  key={entry.id}
                  className="py-2 flex items-center justify-between gap-3 text-xs min-w-0"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-medium">
                      {entry.actorName ?? "System"}
                    </span>{" "}
                    <span className="text-[var(--muted)]">·</span>{" "}
                    <span>{entry.summary}</span>{" "}
                    <span className="text-[var(--muted)]">({verb})</span>
                  </div>
                  <span className="text-[var(--muted)] tabular shrink-0 text-[11px]">
                    {entry.createdAt.slice(0, 16).replace("T", " ")}
                  </span>
                </div>
              );
            })}
          </div>

          {snap.auditFeed.length > 3 ? (
            <details className="group pt-1">
              <summary className="list-none cursor-pointer text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 select-none">
                <span className="group-open:hidden">
                  {tr(t.dashboard.showAllActivity, { count: snap.auditFeed.length })}
                </span>
                <span className="hidden group-open:inline">
                  {t.dashboard.hideActivity}
                </span>
              </summary>
              <div className="divide-y divide-[var(--separator)] mt-2 hairline-t">
                {snap.auditFeed.slice(3).map((entry) => {
                  const verb = t.dashboard.auditActions[entry.action] ?? entry.action;
                  return (
                    <div
                      key={entry.id}
                      className="py-2 flex items-center justify-between gap-3 text-xs min-w-0"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-medium">
                          {entry.actorName ?? "System"}
                        </span>{" "}
                        <span className="text-[var(--muted)]">·</span>{" "}
                        <span>{entry.summary}</span>{" "}
                        <span className="text-[var(--muted)]">({verb})</span>
                      </div>
                      <span className="text-[var(--muted)] tabular shrink-0 text-[11px]">
                        {entry.createdAt.slice(0, 16).replace("T", " ")}
                      </span>
                    </div>
                  );
                })}
              </div>
            </details>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
