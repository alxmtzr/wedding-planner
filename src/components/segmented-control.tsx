"use client";

import * as m from "motion/react-m";
import React, { useId } from "react";

export interface SegmentedOption<T extends string> {
  key: T;
  label: React.ReactNode;
  badge?: React.ReactNode;
  testId?: string;
}

/**
 * Native iOS 26 Segmented Control with Motion spring-sliding indicator pill
 * and horizontal scroll safety on narrow screens.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className = "",
}: {
  value: T;
  onChange: (next: T) => void;
  options: readonly SegmentedOption<T>[];
  ariaLabel?: string;
  className?: string;
}) {
  const pillId = useId();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex items-center rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-1 text-xs font-medium max-w-full overflow-x-auto no-scrollbar ${className}`}
    >
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            role="tab"
            aria-selected={active}
            data-testid={opt.testId}
            onClick={() => onChange(opt.key)}
            className={`relative z-10 shrink-0 px-3.5 sm:px-4 py-1.5 rounded-full cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors duration-200 whitespace-nowrap ${
              active
                ? "text-[var(--foreground)] font-semibold"
                : "text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {active ? (
              <m.span
                layoutId={pillId}
                aria-hidden="true"
                transition={{ type: "spring", stiffness: 520, damping: 38 }}
                className="absolute inset-0 -z-10 rounded-full bg-[var(--surface-solid)] shadow-xs"
              />
            ) : null}
            <span>{opt.label}</span>
            {opt.badge}
          </button>
        );
      })}
    </div>
  );
}
