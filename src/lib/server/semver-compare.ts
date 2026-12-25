export function normalizeVersionTag(raw: string): string {
  return raw.trim().replace(/^[vV]+/, "").trim();
}

function parseCoreParts(raw: string): [number, number, number] | null {
  const cleaned = normalizeVersionTag(raw);
  const core = cleaned.split(/[-+]/)[0];
  const parts = core.split(".");
  if (parts.length < 2 || parts.length > 3) return null;
  const nums = parts.map((p) => Number.parseInt(p, 10));
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;
  return [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseCoreParts(a);
  const pb = parseCoreParts(b);
  if (!pa || !pb) {
    return normalizeVersionTag(a).localeCompare(normalizeVersionTag(b));
  }
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) {
      return pa[i] > pb[i] ? 1 : -1;
    }
  }
  return 0;
}

export function isNewerVersion(current: string, candidateTag: string): boolean {
  const normalized = normalizeVersionTag(candidateTag);
  // Ignore pre-release tags such as 1.0.0-beta.1 or 1.1.0-rc.1
  if (normalized.includes("-")) return false;
  return compareSemver(normalized, current) > 0;
}
