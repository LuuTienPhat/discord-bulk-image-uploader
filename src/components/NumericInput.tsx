"use client";

import { useEffect, useState } from "react";
import {
  commitNumericBlur,
  sanitizeNumericDraft,
  stepNumericValue,
} from "@/lib/client/number-input";

interface NumericInputProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  fallbackValue?: number;
  disabled?: boolean;
  className?: string;
  "data-testid"?: string;
  "aria-label"?: string;
  onChange: (nextValue: number) => void;
}

export function NumericInput({
  value,
  min,
  max,
  step = 1,
  fallbackValue,
  disabled,
  className,
  "data-testid": dataTestId,
  "aria-label": ariaLabel,
  onChange,
}: NumericInputProps) {
  const [draft, setDraft] = useState<string>(String(value));
  const [focused, setFocused] = useState(false);

  // Sync draft when external value changes (e.g. initial /api/settings load) while not actively typing
  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const bounds = { min, max, fallbackValue };

  return (
    <input
      type="text"
      inputMode="numeric"
      role="spinbutton"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      data-testid={dataTestId}
      disabled={disabled}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const result = sanitizeNumericDraft(e.target.value, bounds);
        setDraft(result.draft);
        if (result.value !== null && result.value !== value) {
          onChange(result.value);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const committed = commitNumericBlur(draft, bounds);
        setDraft(committed.draft);
        if (committed.value !== value) {
          onChange(committed.value);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          const next = stepNumericValue(value, step, bounds);
          setDraft(String(next));
          onChange(next);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          const next = stepNumericValue(value, -step, bounds);
          setDraft(String(next));
          onChange(next);
        }
      }}
      className={className}
    />
  );
}
