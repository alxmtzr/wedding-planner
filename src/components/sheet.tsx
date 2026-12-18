"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import React, { useRef, useState } from "react";

/**
 * Native iOS 26 Sheet:
 * - On mobile (<640px): Bottom sheet with grabber pill & touch swipe-down-to-dismiss.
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
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const resolvedOpen = isControlled ? open : internalOpen;
  const handleOpenChange = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (window.innerWidth >= 640) return;
    startYRef.current = e.touches[0]?.clientY ?? null;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const dy = (e.touches[0]?.clientY ?? startYRef.current) - startYRef.current;
    if (dy > 0) setDragY(dy);
  };

  const onTouchEnd = () => {
    if (startYRef.current === null) return;
    if (dragY > 90) {
      handleOpenChange(false);
    }
    startYRef.current = null;
    setDragY(0);
  };

  return (
    <Dialog.Root open={resolvedOpen} onOpenChange={handleOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-40 bg-black/38 backdrop-blur-[6px]" />
        <Dialog.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          style={
            dragY > 0
              ? { transform: `translateY(${dragY}px)`, transition: "none" }
              : undefined
          }
          className="sheet-content liquid-glass fixed z-50 inset-x-0 bottom-0 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[88dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] p-5 pt-3 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 focus:outline-none"
        >
          <div
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            className="shrink-0 touch-none"
          >
            <div className="sm:hidden mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--muted)]/35" />
            <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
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
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-0.5">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
