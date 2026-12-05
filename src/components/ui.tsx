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
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5 min-w-0">
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-[26px] sm:text-[32px] font-semibold tracking-tight leading-tight break-words min-w-0">
            {title}
          </h1>
          {info}
        </div>
        {subtitle ? (
          <p className="text-sm text-[var(--muted)] mt-1 break-words">{subtitle}</p>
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
    primary:
      "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white shadow-xs",
    secondary:
      "bg-[var(--surface-subtle)] hover:opacity-85 text-[var(--foreground)]",
    ghost:
      "bg-transparent hover:bg-[var(--surface-subtle)] text-[var(--foreground)]",
    danger:
      "bg-[var(--danger)]/12 hover:bg-[var(--danger)]/20 text-[var(--danger)]",
  };
  const sizes = {
    sm: "min-h-9 px-3 text-xs rounded-xl font-medium",
    md: "min-h-11 px-4 text-sm rounded-xl font-medium",
  };
  return (
    <button
      className={cn(
        "pressable inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap",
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
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] mb-1.5">
          <span>{label}</span>
          {labelExtra}
        </span>
      ) : null}
      <input
        className={cn(
          "w-full min-w-0 min-h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] text-base sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]/70 border border-transparent focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none transition-colors",
          className,
        )}
        {...props}
      />
      {hint ? (
        <span className="block text-[11px] text-[var(--muted)] mt-1">{hint}</span>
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
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] mb-1.5">
          <span>{label}</span>
          {labelExtra}
        </span>
      ) : null}
      <select
        className={cn(
          "w-full min-w-0 min-h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] text-base sm:text-sm text-[var(--foreground)] border border-transparent focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none transition-colors",
          className,
        )}
        {...props}
      >
        {children}
      </select>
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
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] mb-1.5">
          <span>{label}</span>
          {labelExtra}
        </span>
      ) : null}
      <textarea
        className={cn(
          "w-full min-w-0 p-3.5 rounded-xl bg-[var(--surface-subtle)] text-base sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]/70 border border-transparent focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none transition-colors",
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
    neutral: "bg-[var(--surface-subtle)] text-[var(--muted)]",
    accent: "bg-[var(--accent-soft)] text-[var(--accent)]",
    ok: "bg-[var(--ok)]/14 text-[var(--ok)]",
    warn: "bg-[var(--warn)]/16 text-[var(--warn)]",
    danger: "bg-[var(--danger)]/14 text-[var(--danger)]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium max-w-full truncate",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
