"use client";

import { Check, Trash2 } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

const REVEAL_WIDTH = 88;
const SNAP_THRESHOLD = 46;
const RIGHT_TRIGGER = 72;
const FULL_SWIPE_MIN = 165;

/**
 * Native iOS-style bidirectional swipeable list row wrapper:
 * - Swiping left >= 46px reveals a red "Delete" action button (deep swipe deletes immediately).
 * - Optional `onSwipeRight`: swiping right >= 72px reveals a green quick-action (e.g. Done / Confirmed) and triggers on release.
 * - Vertical scrolling and @dnd-kit drag handles ([data-dnd-handle="true"]) remain untouched.
 */
export function SwipeToDelete({
  onDelete,
  deleteLabel,
  onSwipeRight,
  rightLabel,
  ariaLabel,
  disabled = false,
  children,
}: {
  onDelete: () => void;
  deleteLabel: string;
  onSwipeRight?: () => void;
  rightLabel?: string;
  ariaLabel?: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [fullTriggered, setFullTriggered] = useState(false);

  const gestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    baseOffset: number;
    lock: "none" | "x" | "y";
    movedHorizontally: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    baseOffset: 0,
    lock: "none",
    movedHorizontally: false,
  });

  const suppressClickUntilRef = useRef(0);
  const offsetRef = useRef(0);

  useEffect(() => {
    offsetRef.current = offset;
  }, [offset]);

  // Close revealed action rail when tapping anywhere outside this row.
  useEffect(() => {
    if (offset === 0) return;
    const onPointerDownOutside = (ev: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOffset(0);
      }
    };
    document.addEventListener("pointerdown", onPointerDownOutside, true);
    return () => document.removeEventListener("pointerdown", onPointerDownOutside, true);
  }, [offset]);

  const beginGesture = (clientX: number, clientY: number, target: EventTarget | null) => {
    if (disabled) return false;
    if (target instanceof Element && target.closest('[data-dnd-handle="true"]')) {
      return false;
    }
    gestureRef.current = {
      active: true,
      startX: clientX,
      startY: clientY,
      baseOffset: offsetRef.current,
      lock: "none",
      movedHorizontally: false,
    };
    return true;
  };

  const moveGesture = (
    clientX: number,
    clientY: number,
    cancelableEvent?: { preventDefault: () => void },
  ) => {
    const g = gestureRef.current;
    if (!g.active) return;

    const dx = clientX - g.startX;
    const dy = clientY - g.startY;

    if (g.lock === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        g.lock = "y";
        g.active = false;
        return;
      }
      if (dx > 0 && g.baseOffset === 0 && !onSwipeRight) {
        g.lock = "y";
        g.active = false;
        return;
      }
      g.lock = "x";
      g.movedHorizontally = true;
      setDragging(true);
    }

    if (g.lock === "x") {
      cancelableEvent?.preventDefault();
      const width = containerRef.current?.offsetWidth ?? 320;
      const raw = g.baseOffset + dx;
      const maxRight = onSwipeRight && g.baseOffset === 0 ? 116 : 0;
      const clamped = Math.min(maxRight, Math.max(-width, raw));
      const fullLimit = Math.max(FULL_SWIPE_MIN, Math.round(width * 0.58));
      offsetRef.current = clamped;
      setOffset(clamped);
      setFullTriggered(clamped <= -fullLimit);
    }
  };

  const finishGesture = () => {
    const g = gestureRef.current;
    if (!g.active && g.lock !== "x") return;
    const wasHorizontal = g.movedHorizontally;
    g.active = false;
    g.lock = "none";
    setDragging(false);
    setFullTriggered(false);

    if (!wasHorizontal) return;
    suppressClickUntilRef.current = Date.now() + 280;

    const current = offsetRef.current;
    const width = containerRef.current?.offsetWidth ?? 320;
    const fullSwipeLimit = Math.max(FULL_SWIPE_MIN, Math.round(width * 0.58));

    if (onSwipeRight && current >= RIGHT_TRIGGER) {
      setOffset(0);
      onSwipeRight();
      return;
    }

    if (current <= -fullSwipeLimit) {
      setOffset(-width);
      onDelete();
      return;
    }
    if (current <= -SNAP_THRESHOLD) {
      setOffset(-REVEAL_WIDTH);
    } else {
      setOffset(0);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    beginGesture(e.touches[0].clientX, e.touches[0].clientY, e.target);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    moveGesture(e.touches[0].clientX, e.touches[0].clientY);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (
      e.target instanceof Element &&
      e.target.closest("input, select, textarea, button, a") &&
      offsetRef.current === 0
    ) {
      return;
    }
    if (!beginGesture(e.clientX, e.clientY, e.target)) return;

    const onMouseMove = (ev: MouseEvent) => {
      moveGesture(ev.clientX, ev.clientY, ev);
    };
    const onMouseUp = () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      finishGesture();
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (offset < -10) {
      e.preventDefault();
      e.stopPropagation();
      setOffset(0);
    }
  };

  const revealedLeft = offset < -2;
  const revealedRight = offset > 2 && Boolean(onSwipeRight);
  const rightArmed = offset >= RIGHT_TRIGGER;

  return (
    <div
      ref={containerRef}
      data-swipe-row="true"
      data-swipe-open={offset <= -SNAP_THRESHOLD ? "true" : "false"}
      className="relative overflow-hidden select-none sm:select-auto"
    >
      {/* Positive green iOS swipe-right quick-action rail behind the row */}
      {onSwipeRight ? (
        <div
          className={`absolute inset-y-0 left-0 flex items-center justify-start bg-[var(--ok)] text-white px-4 transition-opacity duration-150 ${
            revealedRight ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          style={{ width: Math.max(REVEAL_WIDTH, Math.ceil(offset)) }}
        >
          <span
            className={`inline-flex items-center gap-1.5 font-semibold text-xs transition-transform duration-150 ${
              rightArmed ? "scale-105" : "opacity-80"
            }`}
          >
            <Check className="h-4 w-4 shrink-0" />
            {rightLabel ? <span className="truncate">{rightLabel}</span> : null}
          </span>
        </div>
      ) : null}

      {/* Destructive red iOS action rail behind the row */}
      <div
        className={`absolute inset-y-0 right-0 flex items-stretch justify-end bg-[var(--danger)] text-white transition-opacity duration-150 ${
          revealedLeft ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        style={{ width: Math.max(REVEAL_WIDTH, Math.ceil(-offset)) }}
      >
        <button
          type="button"
          data-testid="swipe-delete-action"
          aria-label={ariaLabel ?? deleteLabel}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            setOffset(0);
            onDelete();
          }}
          className={`w-full px-3.5 flex flex-col items-center justify-center gap-1 text-white font-semibold text-[11px] cursor-pointer transition-transform duration-150 ${
            fullTriggered ? "scale-105" : ""
          }`}
        >
          <Trash2 className="h-4 w-4 shrink-0" />
          <span className="truncate max-w-20">{deleteLabel}</span>
        </button>
      </div>

      {/* Foreground interactive row */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={finishGesture}
        onTouchCancel={finishGesture}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        style={{
          transform: offset !== 0 ? `translate3d(${offset}px, 0, 0)` : undefined,
          transition: dragging
            ? "none"
            : "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)",
        }}
        className={`relative z-10 ${
          revealedLeft || revealedRight ? "bg-[var(--surface-solid)]" : ""
        }`}
      >
        {children}
      </div>
    </div>
  );
}
