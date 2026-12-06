"use client";

import React, { useState } from "react";
import { Input, Select } from "./ui";

/** Sentinel option value that reveals the free-text input for a new value. */
export const NEW_VALUE = "__new__";

export interface ComboOption {
  value: string;
  label: string;
}

/**
 * Dropdown of preconfigured values with an optional "new value…" entry that reveals
 * a text (or number) input. The final value is submitted through a hidden input
 * named `name`, so it works inside plain <form action> submissions.
 */
export function ComboSelect({
  name,
  label,
  labelExtra,
  options,
  defaultValue = "",
  emptyLabel,
  newLabel,
  newPlaceholder,
  newInputType = "text",
  required = false,
  onValueChange,
}: {
  name: string;
  label?: string;
  labelExtra?: React.ReactNode;
  options: readonly ComboOption[];
  defaultValue?: string;
  /** Label for the empty option (value ""). Omit to hide the empty option. */
  emptyLabel?: string;
  /** Label of the "new value" entry. Omit to disallow custom values. */
  newLabel?: string;
  newPlaceholder?: string;
  newInputType?: "text" | "number";
  required?: boolean;
  onValueChange?: (value: string) => void;
}) {
  const effectiveDefault =
    defaultValue === "" && required && emptyLabel === undefined && options.length > 0
      ? options[0]!.value
      : defaultValue;

  const isKnown = options.some((o) => o.value === effectiveDefault);
  const startsCustom = Boolean(newLabel) && effectiveDefault !== "" && !isKnown;

  const [selected, setSelected] = useState(startsCustom ? NEW_VALUE : effectiveDefault);
  const [custom, setCustom] = useState(startsCustom ? effectiveDefault : "");

  const customMode = selected === NEW_VALUE;
  const finalValue = customMode ? custom.trim() : selected;

  const emit = (v: string) => onValueChange?.(v);

  return (
    <div className="block min-w-0 space-y-2">
      {label ? (
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] px-0.5">
          <span>{label}</span>
          {labelExtra}
        </span>
      ) : null}

      <Select
        data-combo={name}
        aria-label={label ?? name}
        required={required && !customMode}
        value={selected}
        onChange={(e) => {
          const next = e.target.value;
          setSelected(next);
          emit(next === NEW_VALUE ? custom.trim() : next);
        }}
      >
        {emptyLabel !== undefined ? <option value="">{emptyLabel}</option> : null}
        {required && emptyLabel === undefined && options.length === 0 ? (
          <option value="">—</option>
        ) : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {newLabel ? <option value={NEW_VALUE}>＋ {newLabel}</option> : null}
      </Select>

      {customMode ? (
        <div className="animate-expand">
          <Input
            data-combo-input={name}
            aria-label={newPlaceholder ?? newLabel}
            type={newInputType}
            value={custom}
            required={required}
            placeholder={newPlaceholder}
            autoFocus
            onChange={(e) => {
              setCustom(e.target.value);
              emit(e.target.value.trim());
            }}
          />
        </div>
      ) : null}

      <input type="hidden" name={name} value={finalValue} />
    </div>
  );
}
