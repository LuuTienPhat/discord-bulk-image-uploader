export interface NumericBounds {
  min: number;
  max: number;
  fallbackValue?: number;
}

export interface NumericDraftResult {
  draft: string;
  value: number | null;
}

export interface NumericCommitResult {
  draft: string;
  value: number;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/**
 * Sanitizes raw user input while typing/pasting:
 * - Keeps digits only
 * - Strips leading zeros (never produces "010")
 * - Allows empty draft temporarily while editing
 * - Clamps immediately when typed number exceeds `max`
 */
export function sanitizeNumericDraft(
  raw: string,
  bounds: NumericBounds,
): NumericDraftResult {
  const digitsOnly = raw.replace(/\D+/g, "");
  if (!digitsOnly) {
    return { draft: "", value: null };
  }

  const stripped =
    bounds.min >= 1
      ? digitsOnly.replace(/^0+/, "")
      : digitsOnly.replace(/^0+(?=\d)/, "");

  if (!stripped) {
    return { draft: "", value: null };
  }

  const parsed = Number.parseInt(stripped, 10);
  if (!Number.isFinite(parsed)) {
    return { draft: "", value: null };
  }

  if (parsed > bounds.max) {
    return { draft: String(bounds.max), value: bounds.max };
  }

  if (parsed < bounds.min) {
    return { draft: stripped, value: null };
  }

  return { draft: String(parsed), value: parsed };
}

/**
 * Commits a valid clamped integer on blur/submit.
 * - Empty field restores `fallbackValue` (or `min`).
 * - Non-empty number typed below `min` (e.g. "4" when min=10) clamps strictly to `min`.
 */
export function commitNumericBlur(
  raw: string,
  bounds: NumericBounds,
): NumericCommitResult {
  const fallback = clamp(bounds.fallbackValue ?? bounds.min, bounds.min, bounds.max);
  const { draft, value } = sanitizeNumericDraft(raw, bounds);

  if (value === null) {
    if (draft !== "") {
      return { draft: String(bounds.min), value: bounds.min };
    }
    return { draft: String(fallback), value: fallback };
  }

  const clamped = clamp(value, bounds.min, bounds.max);
  return { draft: String(clamped), value: clamped };
}

export function stepNumericValue(
  current: number,
  delta: number,
  bounds: NumericBounds,
): number {
  return clamp(current + delta, bounds.min, bounds.max);
}
