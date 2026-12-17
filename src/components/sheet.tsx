"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import React, { useSyncExternalStore } from "react";
import { Drawer } from "vaul";

function subscribeMedia(cb: () => void) {
  const mq = window.matchMedia("(min-width: 640px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getIsDesktop() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 640px)").matches;
}

/**
 * Native iOS 26 Sheet:
 * - On mobile (<640px): Vaul physics drawer with real finger drag-to-dismiss & grabber pill.
 * - On desktop (>=640px): Centered Liquid Glass modal dialog.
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
  const isDesktop = useSyncExternalStore(subscribeMedia, getIsDesktop, () => false);

  if (isDesktop) {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay fixed inset-0 z-40 bg-black/35 backdrop-blur-[6px]" />
          <Dialog.Content className="sheet-content liquid-glass fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg max-h-[88dvh] overflow-y-auto overflow-x-hidden rounded-[28px] p-6 focus:outline-none">
            <div className="flex items-center justify-between gap-3 mb-5">
              <Dialog.Title className="text-lg font-semibold tracking-tight min-w-0 truncate">
                {title}
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close"
                className="pressable h-8 w-8 shrink-0 rounded-full btn-secondary-glass inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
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

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      {trigger ? <Drawer.Trigger asChild>{trigger}</Drawer.Trigger> : null}
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-black/38 backdrop-blur-[6px]" />
        <Drawer.Content className="sheet-content liquid-glass fixed z-50 inset-x-0 bottom-0 flex flex-col max-h-[92dvh] rounded-t-[28px] p-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] focus:outline-none">
          <div className="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full bg-[var(--muted)]/35" />
          <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
            <Drawer.Title className="text-lg font-semibold tracking-tight min-w-0 truncate">
              {title}
            </Drawer.Title>
            <Drawer.Close
              aria-label="Close"
              className="pressable h-8 w-8 shrink-0 rounded-full btn-secondary-glass inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Drawer.Close>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-0.5">
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
