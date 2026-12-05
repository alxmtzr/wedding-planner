import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import React from "react";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn("surface-card", className)}>{children}</div>;
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight leading-tight">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-sm text-[var(--muted)] mt-1">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="flex items-center gap-2">{action}</div> : null}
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
        "inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer",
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

export function Input({
  label,
  hint,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
}) {
  return (
    <label className="block">
      {label ? (
        <span className="block text-xs font-medium text-[var(--muted)] mb-1.5">
          {label}
        </span>
      ) : null}
      <input
        className={cn(
          "w-full min-h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]/70 border border-transparent focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none transition-colors",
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
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
}) {
  return (
    <label className="block">
      {label ? (
        <span className="block text-xs font-medium text-[var(--muted)] mb-1.5">
          {label}
        </span>
      ) : null}
      <select
        className={cn(
          "w-full min-h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] text-sm text-[var(--foreground)] border border-transparent focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none transition-colors",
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
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
}) {
  return (
    <label className="block">
      {label ? (
        <span className="block text-xs font-medium text-[var(--muted)] mb-1.5">
          {label}
        </span>
      ) : null}
      <textarea
        className={cn(
          "w-full p-3.5 rounded-xl bg-[var(--surface-subtle)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted)]/70 border border-transparent focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none transition-colors",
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
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
