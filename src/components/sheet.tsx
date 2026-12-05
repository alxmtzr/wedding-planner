"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import React from "react";

/**
 * Apple-style sheet: slides up smoothly from the bottom on mobile screens and
 * opens as a clean centered modal sheet on larger screens.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  trigger,
  children,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  trigger?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-40 bg-black/40 backdrop-blur-[3px]" />
        <Dialog.Content className="sheet-content fixed z-50 inset-x-0 bottom-0 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] border border-[var(--separator)] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 shadow-2xl focus:outline-none">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--separator)] sm:hidden" />
          <div className="flex items-center justify-between gap-3 mb-4">
            <Dialog.Title className="text-lg font-semibold tracking-tight min-w-0 truncate">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="pressable h-8 w-8 shrink-0 rounded-full bg-[var(--surface-subtle)] inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
