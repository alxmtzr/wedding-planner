import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Calendar,
  Heart,
  LogOut,
  MapPin,
  Settings,
} from "lucide-react";
import { logoutAction, toggleArchiveProjectAction } from "@/app/actions";
import { LocaleToggle } from "@/components/locale-toggle";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";
import { daysBetween, todayIso } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { listProjects } from "@/server/services/projects";
import { DuplicateProjectSheet, NewProjectSheet } from "./project-sheets";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const user = await requireUser();
  const { locale, t } = await getServerI18n();
  const all = listProjects(getDb(), true);
  const active = all.filter((p) => !p.archivedAt);
  const archived = all.filter((p) => Boolean(p.archivedAt));
  const today = todayIso();

  return (
    <div className="min-h-dvh flex flex-col">
      <div className="sticky top-3 z-20 px-3 sm:px-4">
        <header className="mx-auto max-w-4xl rounded-full liquid-glass px-3.5 h-13 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5 font-semibold text-sm tracking-tight min-w-0">
            <span className="h-8 w-8 shrink-0 rounded-full btn-primary-glass inline-flex items-center justify-center">
              <Heart className="h-3.5 w-3.5 fill-white/25" />
            </span>
            <span className="truncate">{t.appName}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <LocaleToggle locale={locale} />
            <Link
              href="/settings"
              className="pressable min-h-8.5 px-3 rounded-full btn-secondary-glass inline-flex items-center gap-1.5 text-xs font-medium"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.nav.accountSettings}</span>
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                title={t.common.signOut}
                className="pressable h-8.5 w-8.5 rounded-full btn-secondary-glass inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </header>
      </div>

      <main className="animate-page mx-auto w-full max-w-4xl flex-1 px-4 py-8 space-y-8">
        <SectionHeader
          title={t.projects.title}
          subtitle={`${user.displayName} · ${t.projects.subtitle}`}
          action={<NewProjectSheet t={t} defaultOpen={all.length === 0} />}
        />

        {active.length === 0 ? (
          <Card className="p-10 text-center space-y-3">
            <p className="text-sm text-[var(--muted)]">{t.projects.subtitle}</p>
            <div>
              <NewProjectSheet t={t} />
            </div>
          </Card>
        ) : (
          <div className="stagger-children grid gap-4 sm:grid-cols-2">
            {active.map((p) => {
              const days = p.weddingDate ? daysBetween(today, p.weddingDate) : null;
              const couple = [p.partner1, p.partner2].filter(Boolean).join(" & ");
              return (
                <Card
                  key={p.id}
                  interactive
                  className="p-5 sm:p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <Link
                          href={`/p/${p.id}`}
                          className="text-lg font-semibold tracking-tight hover:text-[var(--accent)] transition-colors block truncate"
                        >
                          {p.name}
                        </Link>
                        {couple ? (
                          <p className="text-xs text-[var(--muted)] mt-0.5">{couple}</p>
                        ) : null}
                      </div>
                      {days !== null ? (
                        <Badge tone={days >= 0 ? "accent" : "neutral"} className="shrink-0">
                          {days > 0
                            ? tr(t.projects.daysLeft, { days })
                            : days === 0
                              ? t.projects.todayWedding
                              : tr(t.projects.daysAgo, { days: Math.abs(days) })}
                        </Badge>
                      ) : (
                        <Badge className="shrink-0">{t.projects.noDate}</Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)] pt-1">
                      {p.weddingDate ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                          {p.weddingDate}
                        </span>
                      ) : null}
                      {p.venueCity ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                          {p.venueCity}
                        </span>
                      ) : null}
                      {p.totalBudgetCents !== null ? (
                        <span className="tabular font-semibold text-[var(--foreground)]">
                          {formatMoney(p.totalBudgetCents, locale, false)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 hairline-t">
                    <Link
                      href={`/p/${p.id}`}
                      className="pressable group min-h-9 px-4 rounded-full btn-primary-glass text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <span>{t.projects.open}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <DuplicateProjectSheet sourceId={p.id} sourceName={p.name} t={t} />
                      <form action={toggleArchiveProjectAction.bind(null, p.id, true)}>
                        <Button type="submit" variant="ghost" size="sm" title={t.projects.archive}>
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                      </form>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {archived.length > 0 ? (
          <section className="space-y-3 pt-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] px-1">
              {t.projects.archivedSection}
            </h2>
            <Card className="divide-y divide-[var(--separator)]">
              {archived.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/p/${p.id}`} className="text-sm font-medium hover:underline block truncate">
                      {p.name}
                    </Link>
                    {p.weddingDate ? (
                      <p className="text-xs text-[var(--muted)]">{p.weddingDate}</p>
                    ) : null}
                  </div>
                  <form action={toggleArchiveProjectAction.bind(null, p.id, false)}>
                    <Button type="submit" variant="secondary" size="sm">
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      <span>{t.projects.restore}</span>
                    </Button>
                  </form>
                </div>
              ))}
            </Card>
          </section>
        ) : null}
      </main>
    </div>
  );
}
