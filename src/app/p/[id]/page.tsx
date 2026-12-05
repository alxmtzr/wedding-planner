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
  const { project, budget, guestSummary } = snap;
  const couple = [project.partner1, project.partner2].filter(Boolean).join(" & ");

  const budgetRatio =
    budget.totalBudgetCents && budget.totalBudgetCents > 0
      ? Math.min(1, budget.plannedCents / budget.totalBudgetCents)
      : 0;
  const ringCircumference = 2 * Math.PI * 36;
  const ringOffset = ringCircumference * (1 - budgetRatio);
  const ringStroke =
    budget.state === "over"
      ? "var(--danger)"
      : budget.state === "warning"
        ? "var(--warn)"
        : "var(--accent)";

  const catNameById = new Map(snap.categories.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <SectionHeader
        title={couple || project.name}
        subtitle={
          [project.weddingDate, project.venueCity].filter(Boolean).join(" · ") ||
          t.dashboard.dateNotSet
        }
      />

      {/* Top KPI Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Countdown Card */}
        <Link href={`/p/${id}/settings`} className="block group">
          <Card className="p-5 h-full flex flex-col justify-between gap-4 group-hover:border-[var(--accent)]/40 transition-colors">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--muted)]">
              <span>{t.dashboard.countdownTitle}</span>
              <Calendar className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <div>
              {snap.countdownDays !== null ? (
                <>
                  <p className="text-4xl font-semibold tracking-tight tabular">
                    {Math.max(0, snap.countdownDays)}
                  </p>
                  <p className="text-xs text-[var(--muted)] mt-1">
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
              <p className="text-xs text-[var(--muted)] inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {project.venueCity}
              </p>
            ) : null}
          </Card>
        </Link>

        {/* Budget Ring Card */}
        <Link href={`/p/${id}/costs`} className="block group">
          <Card className="p-5 h-full flex items-center justify-between gap-4 group-hover:border-[var(--accent)]/40 transition-colors">
            <div className="space-y-2 min-w-0">
              <p className="text-xs font-medium text-[var(--muted)]">
                {t.dashboard.budgetTitle}
              </p>
              <p className="text-2xl font-semibold tabular">
                {formatMoney(budget.plannedCents, locale, false)}
              </p>
              <div className="text-xs text-[var(--muted)] space-y-0.5 tabular">
                <p>
                  {t.dashboard.booked}: {formatMoney(budget.bookedCents, locale, false)}
                </p>
                <p>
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
                <span className="text-[11px] text-[var(--muted)]">
                  {t.dashboard.noBudgetSet}
                </span>
              )}
            </div>

            {budget.totalBudgetCents && budget.totalBudgetCents > 0 ? (
              <div className="relative shrink-0 h-22 w-22 flex items-center justify-center">
                <svg className="h-22 w-22 -rotate-90" viewBox="0 0 88 88">
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke="var(--surface-subtle)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke={ringStroke}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute text-xs font-semibold tabular">
                  {Math.round((budget.plannedCents / budget.totalBudgetCents) * 100)}%
                </span>
              </div>
            ) : null}
          </Card>
        </Link>

        {/* Guests Summary Card */}
        <Link href={`/p/${id}/guests`} className="block group">
          <Card className="p-5 h-full flex flex-col justify-between gap-4 group-hover:border-[var(--accent)]/40 transition-colors">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--muted)]">
              <span>{t.dashboard.guestsTitle}</span>
              <Users className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <div>
              <p className="text-3xl font-semibold tabular">{guestSummary.expected}</p>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                {guestSummary.rsvp.yes} {t.dashboard.confirmed} ·{" "}
                {guestSummary.rsvp.pending} {t.dashboard.pending} ·{" "}
                {guestSummary.rsvp.no} {t.dashboard.declined}
              </p>
            </div>
            <p className="text-[11px] text-[var(--muted)]">
              {tr(t.dashboard.headcountBasis, {
                count: snap.projectHeadcountTotal,
                mode:
                  project.headcountMode === "planned"
                    ? t.dashboard.modePlanned
                    : t.dashboard.modeGuestList,
              })}
            </p>
          </Card>
        </Link>
      </div>

      {budget.overlaps.length > 0 ? (
        <Card className="p-3.5 flex items-center gap-2.5 text-xs text-[var(--warn)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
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
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-sm font-semibold">{t.dashboard.upcomingTasks}</h2>
            </div>
            <Link
              href={`/p/${id}/tasks`}
              className="text-xs font-medium text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
            >
              <span>
                {tr(t.dashboard.openTasksCount, {
                  open: snap.openTaskCount,
                  done: snap.doneTaskCount,
                })}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {snap.upcomingTasks.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-3 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--ok)]" />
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
                  className="py-2.5 flex items-center justify-between gap-2 hover:opacity-80"
                >
                  <span className="text-sm truncate">{tk.title}</span>
                  <Badge tone={tk.overdue ? "danger" : "warn"}>{tk.due}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="inline-flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-semibold">{t.dashboard.upcomingPayments}</h2>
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
                  className="py-2.5 flex items-center justify-between gap-2 hover:opacity-80"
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

      {/* Audit Log / Recent Activity Feed */}
      <Card className="p-5 space-y-3">
        <div className="inline-flex items-center gap-2">
          <History className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold">{t.dashboard.recentActivity}</h2>
        </div>

        {snap.auditFeed.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">{t.dashboard.noActivityYet}</p>
        ) : (
          <div className="divide-y divide-[var(--separator)]">
            {snap.auditFeed.map((entry) => (
              <div
                key={entry.id}
                className="py-2 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-semibold">
                    {entry.actorName ?? "System"}
                  </span>{" "}
                  <span className="text-[var(--muted)]">({entry.action})</span> ·{" "}
                  <span>{entry.summary}</span>
                </div>
                <span className="text-[var(--muted)] tabular shrink-0">
                  {entry.createdAt.slice(0, 16).replace("T", " ")}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
