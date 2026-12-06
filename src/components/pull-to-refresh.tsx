"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState, useTransition } from "react";

const DEAD_ZONE = 8;
const TRIGGER_PULL = 60;
const MAX_PULL = 108;
const REST_PULL = 48;

function hasScrolledAncestor(el: Element | null): boolean {
  let node: Element | null = el;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node instanceof HTMLElement && node.scrollTop > 0) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Instagram / iOS-style Pull-to-Refresh for mobile & Home Screen Web App (PWA) usage.
 * Activates only on touch gestures starting at the very top of the page (scrollY <= 1),
 * ignoring modals/sheets, form inputs, and @dnd-kit drag handles.
 */
export function PullToRefresh() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pullDistance, setPullDistance] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [dragging, setDragging] = useState(false);

  const refreshing = timerActive || isPending;
  const busyRef = useRef(false);
  useEffect(() => {
    busyRef.current = refreshing;
  }, [refreshing]);

  const gestureRef = useRef({
    tracking: false,
    engaged: false,
    crossed: false,
    startX: 0,
    startY: 0,
    pullY: 0,
  });

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (busyRef.current || e.touches.length !== 1) return;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollTop > 1) return;

      const target = e.target instanceof Element ? e.target : null;
      if (
        target?.closest(
          '[role="dialog"], .sheet-content, .popover-content, [class*="touch-none"], input, textarea, select',
        )
      ) {
        return;
      }
      if (hasScrolledAncestor(target)) return;

      const touch = e.touches[0]!;
      gestureRef.current = {
        tracking: true,
        engaged: false,
        crossed: false,
        startX: touch.clientX,
        startY: touch.clientY,
        pullY: 0,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g.tracking || busyRef.current || e.touches.length !== 1) return;

      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollTop > 1) {
        g.tracking = false;
        g.engaged = false;
        setDragging(false);
        setPullDistance(0);
        return;
      }

      const touch = e.touches[0]!;
      const dy = touch.clientY - g.startY;
      const dx = touch.clientX - g.startX;

      if (!g.engaged) {
        if (dy < -4 || (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy))) {
          g.tracking = false;
          return;
        }
        if (dy <= DEAD_ZONE) return;
        g.engaged = true;
        setDragging(true);
      }

      if (dy <= DEAD_ZONE) {
        g.pullY = 0;
        setPullDistance(0);
        return;
      }

      if (e.cancelable) e.preventDefault();

      const damped = Math.min(MAX_PULL, Math.pow(dy - DEAD_ZONE, 0.8) * 1.65);
      if (damped >= TRIGGER_PULL && !g.crossed) {
        g.crossed = true;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(10);
          } catch {
            // Ignore vibration restrictions on unsupported browsers.
          }
        }
      } else if (damped < TRIGGER_PULL && g.crossed) {
        g.crossed = false;
      }

      g.pullY = damped;
      setPullDistance(damped);
    };

    const finishGesture = () => {
      const g = gestureRef.current;
      if (!g.tracking) return;
      const shouldRefresh = g.engaged && g.pullY >= TRIGGER_PULL;
      g.tracking = false;
      g.engaged = false;
      g.pullY = 0;
      setDragging(false);
      setPullDistance(0);

      if (shouldRefresh && !busyRef.current) {
        busyRef.current = true;
        setTimerActive(true);
        startTransition(() => {
          router.refresh();
        });
        window.setTimeout(() => {
          setTimerActive(false);
        }, 650);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", finishGesture, { passive: true });
    window.addEventListener("touchcancel", finishGesture, { passive: true });

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", finishGesture);
      window.removeEventListener("touchcancel", finishGesture);
    };
  }, [router]);

  const effectivePull = refreshing ? REST_PULL : pullDistance;
  const progress = Math.min(1, effectivePull / TRIGGER_PULL);
  const visible = effectivePull > 1 || refreshing;
  const ready = pullDistance >= TRIGGER_PULL || refreshing;
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - (refreshing ? 0.78 : progress));

  return (
    <div
      data-testid="pull-to-refresh"
      data-refreshing={refreshing ? "true" : "false"}
      aria-hidden={!visible}
      style={{
        transform: `translate3d(-50%, ${visible ? Math.round(effectivePull - 10) : -56}px, 0) scale(${
          visible ? (ready ? 1 : 0.82 + progress * 0.18) : 0.7
        })`,
        opacity: visible ? Math.min(1, progress * 1.35 + (refreshing ? 1 : 0)) : 0,
        transition: dragging
          ? "opacity 90ms linear"
          : "transform 320ms cubic-bezier(0.32, 0.72, 0, 1), opacity 220ms ease",
      }}
      className="fixed left-1/2 top-[calc(env(safe-area-inset-top)+0.5rem)] z-50 pointer-events-none"
    >
      <div className="h-10.5 w-10.5 rounded-full liquid-glass flex items-center justify-center relative">
        <svg
          className={`absolute inset-0 h-full w-full -rotate-90 ${
            refreshing ? "animate-spin" : ""
          }`}
          viewBox="0 0 38 38"
        >
          <circle
            cx="19"
            cy="19"
            r={radius}
            fill="none"
            stroke="var(--separator)"
            strokeWidth="2.25"
          />
          <circle
            cx="19"
            cy="19"
            r={radius}
            fill="none"
            stroke={ready ? "var(--accent)" : "var(--muted)"}
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <RefreshCw
          style={{
            transform: refreshing ? undefined : `rotate(${Math.round(progress * 240)}deg)`,
          }}
          className={`h-4 w-4 transition-colors duration-150 ${
            refreshing ? "animate-spin text-[var(--accent)]" : ready ? "text-[var(--accent)]" : "text-[var(--muted)]"
          }`}
        />
      </div>
    </div>
  );
}
