"use client";

import { useTransition } from "react";
import { switchLocaleAction } from "@/app/actions";
import type { Locale } from "@/i18n";

export function LocaleToggle({ locale }: { locale: Locale }) {
  const [pending, startTransition] = useTransition();
  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex items-center rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-[11px] font-semibold"
    >
      {(["de", "en"] as const).map((lang) => {
        const active = locale === lang;
        return (
          <button
            key={lang}
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => switchLocaleAction(lang))}
            className={`pressable px-2.5 py-1 rounded-full transition-all duration-200 cursor-pointer uppercase ${
              active
                ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {lang}
          </button>
        );
      })}
    </div>
  );
}
