"use client";

import React, { useLayoutEffect, useRef, useState } from "react";

export interface SegmentedOption<T extends string> {
  key: T;
  label: React.ReactNode;
  badge?: React.ReactNode;
  testId?: string;
}

/**
 * Native iOS 26 Segmented Control with smooth sliding indicator pill.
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const btn = btnRefs.current[value];
      const container = containerRef.current;
      if (!btn || !container) return;
      setIndicator({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [value, options]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-1 text-xs font-medium max-w-full ${className}`}
    >
      {indicator ? (
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 rounded-full bg-[var(--surface-solid)] shadow-xs pointer-events-none"
          style={{
            left: indicator.left,
            width: indicator.width,
            transition:
              "left 280ms cubic-bezier(0.32, 0.72, 0, 1), width 280ms cubic-bezier(0.32, 0.72, 0, 1)",
          }}
        />
      ) : null}

      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <button
            key={opt.key}
            ref={(el) => {
              btnRefs.current[opt.key] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            data-testid={opt.testId}
            onClick={() => onChange(opt.key)}
            className={`relative z-10 px-3.5 sm:px-4 py-1.5 rounded-full cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors duration-200 whitespace-nowrap ${
              active
                ? "text-[var(--foreground)] font-semibold"
                : "text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            <span>{opt.label}</span>
            {opt.badge}
          </button>
        );
      })}
    </div>
  );
}
