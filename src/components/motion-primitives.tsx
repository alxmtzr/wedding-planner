"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import React from "react";

const SPRING_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Smooth height + opacity accordion collapse using Motion.
 * When `keepMounted` is true, children stay in DOM (preserving form inputs) while visually collapsing to 0px.
 */
export function MotionCollapse({
  open,
  keepMounted = false,
  className = "",
  children,
}: {
  open: boolean;
  keepMounted?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  if (keepMounted) {
    return (
      <m.div
        initial={false}
        animate={
          open
            ? { height: "auto", opacity: 1 }
            : { height: 0, opacity: 0 }
        }
        transition={{ duration: 0.24, ease: SPRING_EASE }}
        aria-hidden={!open}
        className={`overflow-hidden ${open ? "" : "pointer-events-none"} ${className}`}
      >
        {children}
      </m.div>
    );
  }

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <m.div
          key="collapse"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: SPRING_EASE }}
          className={`overflow-hidden ${className}`}
        >
          {children}
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Smooth spring-animated horizontal progress fill.
 */
export function MotionBar({
  pct,
  className = "bg-[var(--accent)]",
}: {
  pct: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <m.div
      initial={{ width: 0 }}
      animate={{ width: `${clamped}%` }}
      transition={{ type: "spring", stiffness: 220, damping: 28 }}
      className={`h-full rounded-full ${className}`}
    />
  );
}

/**
 * Crisp Trade-Republic-style tab panel entrance.
 */
export function MotionTabPanel({
  tabKey,
  children,
}: {
  tabKey: string;
  children: React.ReactNode;
}) {
  return (
    <m.div
      key={tabKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: SPRING_EASE }}
    >
      {children}
    </m.div>
  );
}

/**
 * Spring-animated SVG progress ring for Dashboard budget card.
 */
export function MotionRing({
  circumference,
  offset,
  stroke,
}: {
  circumference: number;
  offset: number;
  stroke: string;
}) {
  return (
    <m.circle
      cx="44"
      cy="44"
      r="36"
      fill="none"
      stroke={stroke}
      strokeWidth="8.5"
      strokeLinecap="round"
      strokeDasharray={circumference}
      initial={{ strokeDashoffset: circumference }}
      animate={{ strokeDashoffset: offset }}
      transition={{ type: "spring", stiffness: 180, damping: 24 }}
    />
  );
}
