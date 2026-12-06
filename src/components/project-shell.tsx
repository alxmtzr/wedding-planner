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

  const userInitial = userDisplayName.trim().charAt(0).toUpperCase() || "•";

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip flex flex-col md:flex-row">
      {/* Desktop floating Liquid Glass sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:top-3.5 md:bottom-3.5 md:left-3.5 rounded-[26px] liquid-glass p-3.5 justify-between z-30">
        <div className="space-y-5">
          <Link
            href="/projects"
            className="pressable flex items-center justify-between gap-2 rounded-2xl p-2 hover:bg-[var(--surface-subtle)]"
            title={t.nav.allProjects}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <span className="h-8 w-8 shrink-0 rounded-[11px] btn-primary-glass inline-flex items-center justify-center">
                <Heart className="h-4 w-4 fill-white/25" />
              </span>
              <span className="truncate text-sm font-semibold tracking-tight">
                {project.name}
              </span>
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
                  className={`pressable group flex items-center gap-3 px-3.5 min-h-10.5 rounded-2xl text-sm font-medium transition-all duration-200 ${
                    item.active
                      ? "bg-[var(--surface-solid)] text-[var(--accent)] shadow-xs border border-[var(--glass-border)]"
                      : "text-[var(--foreground)]/80 hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] border border-transparent"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      item.active ? "scale-110 text-[var(--accent)]" : "group-hover:scale-105"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-3 hairline-t">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className="h-6 w-6 shrink-0 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold inline-flex items-center justify-center">
                {userInitial}
              </span>
              <span className="text-xs font-medium text-[var(--muted)] truncate">
                {userDisplayName}
              </span>
            </span>
            <LocaleToggle locale={locale} />
          </div>
          <Link
            href="/settings"
            className="pressable flex items-center gap-2.5 px-3 min-h-9 rounded-2xl text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)]"
          >
            <UserCog className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t.nav.accountSettings}</span>
          </Link>
          {allProjects.length > 1 ? (
            <Link
              href="/projects"
              className="block px-3 py-1 text-[11px] font-medium text-[var(--accent)] hover:underline truncate"
            >
              {t.nav.allProjects} ({allProjects.length})
            </Link>
          ) : null}
        </div>
      </aside>

      {/* Mobile Liquid Glass top bar */}
      <header className="md:hidden frosted sticky top-0 z-20 hairline-b w-full">
        <div className="px-3.5 h-13 flex items-center justify-between gap-2 min-w-0">
          <Link
            href="/projects"
            className="pressable inline-flex items-center gap-2 min-w-0 flex-1 text-sm font-semibold tracking-tight py-1"
          >
            <span className="h-7 w-7 shrink-0 rounded-[9px] btn-primary-glass inline-flex items-center justify-center">
              <Heart className="h-3.5 w-3.5 fill-white/25" />
            </span>
            <span className="truncate">{project.name}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
          </Link>
          <div className="flex items-center gap-1.5 shrink-0">
            <LocaleToggle locale={locale} />
            <Link
              href="/settings"
              aria-label={t.nav.accountSettings}
              className="pressable h-8 w-8 rounded-full btn-secondary-glass inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <UserCog className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main content area */}
      <main className="flex-1 min-w-0 w-full max-w-full md:pl-[16.5rem] pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-10">
        <div
          key={pathname}
          className="animate-page mx-auto max-w-5xl w-full min-w-0 px-4 sm:px-6 py-5 sm:py-8"
        >
          {children}
        </div>
      </main>

      {/* Mobile iOS 26 floating Liquid Glass tab bar pill */}
      <nav className="md:hidden fixed inset-x-2.5 bottom-[max(0.55rem,env(safe-area-inset-bottom))] z-30 rounded-[26px] liquid-glass px-1 py-1">
        <div className="grid grid-cols-5 gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`pressable min-w-0 py-1.5 rounded-[20px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-all duration-200 ${
                  item.active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <Icon
                  className={`h-[19px] w-[19px] transition-transform duration-200 ${
                    item.active ? "scale-110" : "scale-100"
                  }`}
                />
                <span className="truncate max-w-full px-0.5 leading-tight">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
