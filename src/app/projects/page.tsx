import Link from "next/link";
import { Archive, ArchiveRestore, Calendar, Heart, LogOut, MapPin, Settings } from "lucide-react";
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
      <header className="frosted sticky top-0 z-20 hairline-b">
        <div className="mx-auto max-w-4xl px-4 h-14 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 font-semibold text-sm">
            <span className="h-7 w-7 rounded-lg bg-[var(--accent)] text-white inline-flex items-center justify-center">
              <Heart className="h-3.5 w-3.5" />
            </span>
            <span>{t.appName}</span>
          </div>
          <div className="flex items-center gap-2">
            <LocaleToggle locale={locale} />
            <Link
              href="/settings"
              className="min-h-9 px-3 rounded-xl bg-[var(--surface-subtle)] inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-85"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.nav.accountSettings}</span>
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                title={t.common.signOut}
                className="min-h-9 px-2.5 rounded-xl bg-[var(--surface-subtle)] inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 space-y-8">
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
          <div className="grid gap-4 sm:grid-cols-2">
            {active.map((p) => {
              const days = p.weddingDate ? daysBetween(today, p.weddingDate) : null;
              const couple = [p.partner1, p.partner2].filter(Boolean).join(" & ");
              return (
                <Card key={p.id} className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/p/${p.id}`}
                          className="text-lg font-semibold tracking-tight hover:text-[var(--accent)]"
                        >
                          {p.name}
                        </Link>
                        {couple ? (
                          <p className="text-xs text-[var(--muted)]">{couple}</p>
                        ) : null}
                      </div>
                      {days !== null ? (
                        <Badge tone={days >= 0 ? "accent" : "neutral"}>
                          {days > 0
                            ? tr(t.projects.daysLeft, { days })
                            : days === 0
                              ? t.projects.todayWedding
                              : tr(t.projects.daysAgo, { days: Math.abs(days) })}
                        </Badge>
                      ) : (
                        <Badge>{t.projects.noDate}</Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)] pt-1">
                      {p.weddingDate ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {p.weddingDate}
                        </span>
                      ) : null}
                      {p.venueCity ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {p.venueCity}
                        </span>
                      ) : null}
                      {p.totalBudgetCents !== null ? (
                        <span className="tabular font-medium text-[var(--foreground)]">
                          {formatMoney(p.totalBudgetCents, locale, false)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 hairline-t">
                    <Link
                      href={`/p/${p.id}`}
                      className="min-h-9 px-3.5 rounded-xl bg-[var(--accent)] text-white text-xs font-medium inline-flex items-center hover:bg-[var(--accent-hover)]"
                    >
                      {t.projects.open}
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
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              {t.projects.archivedSection}
            </h2>
            <Card className="divide-y divide-[var(--separator)]">
              {archived.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <Link href={`/p/${p.id}`} className="text-sm font-medium hover:underline">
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
