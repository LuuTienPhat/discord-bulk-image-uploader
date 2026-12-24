export type GalleryDensity = "compact" | "standard" | "large";

export const GALLERY_PAGE_SIZE_STORAGE_KEY =
  "discord-uploader-gallery-page-size";
export const GALLERY_DENSITY_STORAGE_KEY = "discord-uploader-gallery-density";

/**
 * Multiples of 12 (divisible by 1, 2, 3, 4, 6 columns) to prevent orphan items
 * on the final row across responsive breakpoints while letting users keep the grid compact.
 */
export const GALLERY_PAGE_SIZE_OPTIONS = [12, 24, 36, 48] as const;
export type GalleryPageSize = (typeof GALLERY_PAGE_SIZE_OPTIONS)[number];

export const DEFAULT_GALLERY_PAGE_SIZE: GalleryPageSize = 24;
export const DEFAULT_GALLERY_DENSITY: GalleryDensity = "standard";

export const GALLERY_GRID_CLASS: Record<GalleryDensity, string> = {
  compact:
    "grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8",
  standard:
    "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6",
  large: "grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4",
};

export function normalizeGalleryPageSize(
  raw: string | number | null | undefined,
): GalleryPageSize {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (
    (GALLERY_PAGE_SIZE_OPTIONS as readonly number[]).includes(num)
  ) {
    return num as GalleryPageSize;
  }
  return DEFAULT_GALLERY_PAGE_SIZE;
}

export function normalizeGalleryDensity(
  raw: string | null | undefined,
): GalleryDensity {
  if (raw === "compact" || raw === "standard" || raw === "large") {
    return raw;
  }
  return DEFAULT_GALLERY_DENSITY;
}
