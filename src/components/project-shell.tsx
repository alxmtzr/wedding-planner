"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as m from "motion/react-m";
import {
  CheckSquare,
  ChevronDown,
  Euro,
  LayoutDashboard,
  SlidersHorizontal,
  UserCog,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AppBrandIcon } from "./app-brand-icon";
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

  const [tabMinimized, setTabMinimized] = useState(false);
  const lastScrollY = useRef(0);

  // iOS 26 scroll-reactive Tab Bar minimization on mobile
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 48) {
        setTabMinimized(false);
      } else if (y - lastScrollY.current > 14) {
        setTabMinimized(true);
      } else if (lastScrollY.current - y > 10) {
        setTabMinimized(false);
      }
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // 4 clean primary iOS tabs (Settings moves to top bar gear icon per iOS 26 HIG)
  const mobileNavItems = [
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
  ];

  const desktopNavItems = [
    ...mobileNavItems,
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
              <AppBrandIcon size="md" />
              <span className="truncate text-sm font-semibold tracking-tight">
                {project.name}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted)]" />
          </Link>

          <nav className="space-y-1">
            {desktopNavItems.map((item) => {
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

      {/* Mobile iOS 26 Floating Liquid Glass Top Bar */}
      <header className="md:hidden frosted sticky top-0 z-20 hairline-b w-full">
        <div className="px-4 h-12.5 flex items-center justify-between gap-2 min-w-0">
          <Link
            href="/projects"
            className="pressable inline-flex items-center gap-2 min-w-0 flex-1 text-sm font-semibold tracking-tight py-1"
          >
            <AppBrandIcon size="sm" />
            <span className="truncate">{project.name}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
          </Link>
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href={`${base}/settings`}
              aria-label={t.nav.settings}
              className={`pressable h-8 w-8 rounded-full inline-flex items-center justify-center transition-colors ${
                pathname.startsWith(`${base}/settings`)
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "btn-secondary-glass text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </Link>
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

      {/* Main content area — content scrolls cleanly underneath the floating Liquid Glass Tab Bar */}
      <main className="flex-1 min-w-0 w-full max-w-full md:pl-[16.5rem] pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10">
        <div
          key={pathname}
          className="animate-page mx-auto max-w-5xl w-full min-w-0 px-4 sm:px-6 py-4 sm:py-8"
        >
          {children}
        </div>
      </main>

      {/* Mobile iOS 26 Floating 4-Tab Liquid Glass Capsule (minimizes smoothly on scroll down) */}
      <nav
        aria-label="Primary"
        className={`md:hidden fixed inset-x-4 bottom-[max(0.65rem,env(safe-area-inset-bottom))] z-30 rounded-full liquid-glass px-1.5 py-1 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          tabMinimized ? "translate-y-2 scale-[0.94] opacity-90" : "translate-y-0 scale-100 opacity-100"
        }`}
      >
        <div className="grid grid-cols-4 gap-1">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`pressable relative z-10 min-w-0 py-1.5 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors duration-200 ${
                  item.active
                    ? "text-[var(--foreground)] font-semibold"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {item.active ? (
                  <m.span
                    layoutId="mobile-bottom-tab-pill"
                    aria-hidden="true"
                    transition={{ type: "spring", stiffness: 500, damping: 36 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--accent-soft)]"
                  />
                ) : null}
                <Icon
                  className={`h-[19px] w-[19px] transition-transform duration-200 ${
                    item.active ? "scale-105" : "scale-100"
                  }`}
                />
                <span className="truncate max-w-full px-1 leading-tight">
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
