"use client";

import * as Popover from "@radix-ui/react-popover";
import { Info } from "lucide-react";
import React from "react";

/**
 * Accessible Apple-style (i) info button & callout popover.
 * Works with tap on mobile and click/keyboard on desktop, with automatic
 * viewport collision padding so it never overflows narrow screens.
 */
export function InfoPopover({
  title,
  text,
  label = "Info",
}: {
  title?: string;
  text: string;
  label?: string;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={title ?? label}
          onClick={(e) => e.stopPropagation()}
          className="pressable inline-flex items-center justify-center h-6 w-6 -my-0.5 rounded-full text-[var(--muted)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer shrink-0"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="center"
          sideOffset={8}
          collisionPadding={16}
          onClick={(e) => e.stopPropagation()}
          className="popover-content z-50 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-[var(--surface)] border border-[var(--separator)] p-3.5 shadow-xl text-xs leading-relaxed text-[var(--foreground)] focus:outline-none"
        >
          {title ? <p className="font-semibold mb-1">{title}</p> : null}
          <p className="text-[var(--muted)]">{text}</p>
          <Popover.Arrow className="fill-[var(--surface)]" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
