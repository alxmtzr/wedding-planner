"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  ChevronDown,
  Euro,
  Heart,
  LayoutDashboard,
  SlidersHorizontal,
  UserCog,
  Users,
} from "lucide-react";
import { LocaleToggle } from "./locale-toggle";
import type { Dictionary, Locale } from "@/i18n";

interface NavProject {
  id: string;
  name: string;
}

export function ProjectShell({
  project,
  allProjects,
  userDisplayName,
  locale,
  t,
  children,
}: {
  project: NavProject;
  allProjects: NavProject[];
  userDisplayName: string;
  locale: Locale;
  t: Dictionary;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const base = `/p/${project.id}`;

  const navItems = [
    {
      href: base,
      label: t.nav.overview,
      icon: LayoutDashboard,
      active: pathname === base,
    },
    {
      href: `${base}/costs`,
      label: t.nav.costs,
      icon: Euro,
      active: pathname.startsWith(`${base}/costs`) || pathname.startsWith(`${base}/offers`),
    },
    {
      href: `${base}/guests`,
      label: t.nav.guests,
      icon: Users,
      active: pathname.startsWith(`${base}/guests`),
    },
    {
      href: `${base}/tasks`,
      label: t.nav.tasks,
      icon: CheckSquare,
      active: pathname.startsWith(`${base}/tasks`),
    },
    {
      href: `${base}/settings`,
      label: t.nav.settings,
      icon: SlidersHorizontal,
      active: pathname.startsWith(`${base}/settings`),
    },
  ];

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip flex flex-col md:flex-row">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-[var(--surface)] border-r border-[var(--separator)] p-4 justify-between z-30">
        <div className="space-y-5">
          <Link
            href="/projects"
            className="pressable flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 hover:bg-[var(--surface-subtle)]"
            title={t.nav.allProjects}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <span className="h-8 w-8 shrink-0 rounded-xl bg-[var(--accent)] text-white inline-flex items-center justify-center shadow-xs">
                <Heart className="h-4 w-4" />
              </span>
              <span className="truncate text-sm font-semibold">{project.name}</span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted)]" />
          </Link>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`pressable flex items-center gap-3 px-3 min-h-10 rounded-xl text-sm font-medium ${
                    item.active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--foreground)]/85 hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-3 hairline-t">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs text-[var(--muted)] truncate">{userDisplayName}</span>
            <LocaleToggle locale={locale} />
          </div>
          <Link
            href="/settings"
            className="pressable flex items-center gap-2.5 px-3 min-h-9 rounded-xl text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)]"
          >
            <UserCog className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t.nav.accountSettings}</span>
          </Link>
          {allProjects.length > 1 ? (
            <Link
              href="/projects"
              className="block px-3 py-1 text-[11px] text-[var(--accent)] hover:underline truncate"
            >
              {t.nav.allProjects} ({allProjects.length})
            </Link>
          ) : null}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden frosted sticky top-0 z-20 hairline-b w-full">
        <div className="px-4 h-13 flex items-center justify-between gap-2 min-w-0">
          <Link
            href="/projects"
            className="pressable inline-flex items-center gap-2 min-w-0 flex-1 text-sm font-semibold"
          >
            <span className="h-7 w-7 shrink-0 rounded-lg bg-[var(--accent)] text-white inline-flex items-center justify-center shadow-xs">
              <Heart className="h-3.5 w-3.5" />
            </span>
            <span className="truncate">{project.name}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
          </Link>
          <div className="flex items-center gap-1.5 shrink-0">
            <LocaleToggle locale={locale} />
            <Link
              href="/settings"
              aria-label={t.nav.accountSettings}
              className="pressable h-8 w-8 rounded-full bg-[var(--surface-subtle)] inline-flex items-center justify-center text-[var(--muted)]"
            >
              <UserCog className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main content area: min-w-0 prevents flex child horizontal overflow! */}
      <main className="flex-1 min-w-0 w-full max-w-full md:pl-60 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-10">
        <div
          key={pathname}
          className="animate-page mx-auto max-w-5xl w-full min-w-0 px-4 sm:px-6 py-5 sm:py-8"
        >
          {children}
        </div>
      </main>

      {/* Mobile Apple-style bottom tab bar */}
      <nav className="md:hidden frosted fixed inset-x-0 bottom-0 z-30 hairline-t pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-14 px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`pressable flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium rounded-xl my-1 transition-colors ${
                  item.active ? "text-[var(--accent)]" : "text-[var(--muted)]"
                }`}
              >
                <Icon
                  className={`h-5 w-5 transition-transform duration-200 ${
                    item.active ? "scale-110" : "scale-100"
                  }`}
                />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
