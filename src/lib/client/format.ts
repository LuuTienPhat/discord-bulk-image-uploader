import { Locale } from "@/lib/client/i18n";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx++;
  }
  return `${value >= 100 || unitIdx === 0 ? Math.round(value) : value.toFixed(1)} ${units[unitIdx]}`;
}

export function formatNumber(value: number, locale: Locale = "vi"): string {
  return value.toLocaleString(locale === "en" ? "en-US" : "vi-VN");
}

export function formatEta(
  seconds: number | null,
  locale: Locale = "vi",
): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "—";
  if (seconds === 0) return locale === "en" ? "0s" : "0 giây";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (locale === "en") {
    if (h > 0) return `${h}h ${m}m ${s}s`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }
  if (h > 0) return `${h}g ${m}p ${s}s`;
  if (m > 0) return `${m}p ${s}s`;
  return `${s} giây`;
}

export function formatDateTime(
  iso: string | null,
  locale: Locale = "vi",
): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export function buildThumbnailUrl(
  dir: string,
  fileName: string,
  fromUploaded = false,
): string {
  const params = new URLSearchParams({
    dir,
    file: fileName,
  });
  if (fromUploaded) {
    params.set("uploaded", "true");
  }
  return `/api/folders/thumbnail?${params.toString()}`;
}
