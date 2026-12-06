import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import React from "react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Card({
  className,
  interactive = false,
  children,
}: {
  className?: string;
  interactive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "surface-card min-w-0 max-w-full",
        interactive && "interactive-card",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  info,
  action,
}: {
  title: string;
  subtitle?: string;
  info?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5 min-w-0">
      <div className={cn("min-w-0 flex-1", subtitle ? "basis-56" : "basis-32")}>
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.026em] leading-[1.12] break-words min-w-0">
            {title}
          </h1>
          {info}
        </div>
        {subtitle ? (
          <p className="text-sm text-[var(--muted)] mt-1 break-words leading-relaxed">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? (
        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          {action}
        </div>
      ) : null}
    </div>
  );
}

export function BackPill({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="pressable group inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full btn-secondary-glass text-xs font-semibold text-[var(--accent)] w-fit max-w-full"
    >
      <ArrowLeft className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
      <span className="truncate">{children}</span>
    </Link>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md";
}) {
  const styles: Record<ButtonVariant, string> = {
    primary: "btn-primary-glass",
    secondary: "btn-secondary-glass text-[var(--foreground)]",
    ghost:
      "bg-transparent hover:bg-[var(--surface-subtle)] text-[var(--foreground)]",
    danger:
      "bg-[var(--danger)]/12 hover:bg-[var(--danger)]/20 border border-[var(--danger)]/20 text-[var(--danger)]",
  };
  const sizes = {
    sm: "min-h-9 px-3.5 text-xs rounded-full font-medium",
    md: "min-h-11 px-5 text-sm rounded-full font-medium",
  };
  return (
    <button
      className={cn(
        "pressable inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[var(--accent-ring)]",
        styles[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Note: `text-base sm:text-sm` (16px on mobile, 14px on desktop) prevents iOS Safari
 * from forcibly zooming in on the viewport when tapping inputs!
 */
export function Input({
  label,
  labelExtra,
  hint,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  labelExtra?: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block min-w-0">
      {label ? (
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] mb-1.5 px-0.5">
          <span>{label}</span>
          {labelExtra}
        </span>
      ) : null}
      <input
        className={cn(
          "w-full min-w-0 min-h-11 px-3.5 rounded-2xl bg-[var(--surface-subtle)] text-base sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]/65 border border-[var(--glass-border)] focus:border-[var(--accent)]/60 focus:bg-[var(--surface-solid)] focus:ring-4 focus:ring-[var(--accent-ring)] focus:outline-none transition-all duration-200",
          className,
        )}
        {...props}
      />
      {hint ? (
        <span className="block text-[11px] text-[var(--muted)] mt-1 px-0.5">{hint}</span>
      ) : null}
    </label>
  );
}

export function Select({
  label,
  labelExtra,
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  labelExtra?: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      {label ? (
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] mb-1.5 px-0.5">
          <span>{label}</span>
          {labelExtra}
        </span>
      ) : null}
      <span className="relative block min-w-0">
        <select
          className={cn(
            "appearance-none w-full min-w-0 min-h-11 pl-3.5 pr-9 rounded-2xl bg-[var(--surface-subtle)] text-base sm:text-sm text-[var(--foreground)] border border-[var(--glass-border)] focus:border-[var(--accent)]/60 focus:bg-[var(--surface-solid)] focus:ring-4 focus:ring-[var(--accent-ring)] focus:outline-none transition-all duration-200 cursor-pointer",
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none h-4 w-4 text-[var(--muted)] absolute right-3 top-1/2 -translate-y-1/2" />
      </span>
    </label>
  );
}

export function Textarea({
  label,
  labelExtra,
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  labelExtra?: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      {label ? (
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] mb-1.5 px-0.5">
          <span>{label}</span>
          {labelExtra}
        </span>
      ) : null}
      <textarea
        className={cn(
          "w-full min-w-0 p-3.5 rounded-2xl bg-[var(--surface-subtle)] text-base sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]/65 border border-[var(--glass-border)] focus:border-[var(--accent)]/60 focus:bg-[var(--surface-solid)] focus:ring-4 focus:ring-[var(--accent-ring)] focus:outline-none transition-all duration-200",
          className,
        )}
        {...props}
      />
    </label>
  );
}

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: "neutral" | "accent" | "ok" | "warn" | "danger";
  children: React.ReactNode;
  className?: string;
}) {
  const tones = {
    neutral:
      "bg-[var(--surface-subtle)] text-[var(--muted)] border-[var(--glass-border)]",
    accent:
      "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/18",
    ok: "bg-[var(--ok)]/13 text-[var(--ok)] border-[var(--ok)]/20",
    warn: "bg-[var(--warn)]/15 text-[var(--warn)] border-[var(--warn)]/22",
    danger: "bg-[var(--danger)]/13 text-[var(--danger)] border-[var(--danger)]/20",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border max-w-full truncate",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
