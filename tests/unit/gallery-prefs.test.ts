import { describe, expect, it } from "vitest";
import {
  DEFAULT_GALLERY_DENSITY,
  DEFAULT_GALLERY_PAGE_SIZE,
  GALLERY_GRID_CLASS,
  GALLERY_PAGE_SIZE_OPTIONS,
  normalizeGalleryDensity,
  normalizeGalleryPageSize,
} from "@/lib/client/gallery-prefs";

describe("gallery-prefs", () => {
  it("uses 24 as default page size and offers multiples of 12 (12/24/36/48)", () => {
    expect(DEFAULT_GALLERY_PAGE_SIZE).toBe(24);
    expect(GALLERY_PAGE_SIZE_OPTIONS).toEqual([12, 24, 36, 48]);
    for (const opt of GALLERY_PAGE_SIZE_OPTIONS) {
      expect(opt % 12).toBe(0);
    }
  });

  it("normalizes saved page size strictly to allowed presets", () => {
    expect(normalizeGalleryPageSize("12")).toBe(12);
    expect(normalizeGalleryPageSize("24")).toBe(24);
    expect(normalizeGalleryPageSize("36")).toBe(36);
    expect(normalizeGalleryPageSize("48")).toBe(48);
    expect(normalizeGalleryPageSize("999")).toBe(24);
    expect(normalizeGalleryPageSize("abc")).toBe(24);
    expect(normalizeGalleryPageSize(null)).toBe(24);
  });

  it("normalizes gallery density and maps each preset to responsive grid classes", () => {
    expect(DEFAULT_GALLERY_DENSITY).toBe("standard");
    expect(normalizeGalleryDensity("compact")).toBe("compact");
    expect(normalizeGalleryDensity("standard")).toBe("standard");
    expect(normalizeGalleryDensity("large")).toBe("large");
    expect(normalizeGalleryDensity("invalid")).toBe("standard");
    expect(normalizeGalleryDensity(undefined)).toBe("standard");

    expect(GALLERY_GRID_CLASS.compact).toContain("xl:grid-cols-8");
    expect(GALLERY_GRID_CLASS.standard).toContain("xl:grid-cols-6");
    expect(GALLERY_GRID_CLASS.large).toContain("xl:grid-cols-4");
  });
});
