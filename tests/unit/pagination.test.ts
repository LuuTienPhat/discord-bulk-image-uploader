import { describe, expect, it } from "vitest";
import {
  clampPageNumber,
  generatePaginationRange,
  paginateItems,
} from "@/lib/client/pagination";

describe("pagination utility", () => {
  it("returns [1] for 1 page or invalid totalPages", () => {
    expect(generatePaginationRange(1, 1)).toEqual([1]);
    expect(generatePaginationRange(1, 0)).toEqual([1]);
  });

  it("shows all page numbers without ellipsis when totalPages is small (<= 7)", () => {
    expect(generatePaginationRange(1, 3)).toEqual([1, 2, 3]);
    expect(generatePaginationRange(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(generatePaginationRange(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("uses sliding window with trailing ellipsis near the start of large datasets", () => {
    expect(generatePaginationRange(1, 167)).toEqual([
      1,
      2,
      3,
      4,
      5,
      "ellipsis",
      167,
    ]);
    expect(generatePaginationRange(3, 167)).toEqual([
      1,
      2,
      3,
      4,
      5,
      "ellipsis",
      167,
    ]);
  });

  it("uses both leading and trailing ellipsis in the middle of large datasets", () => {
    expect(generatePaginationRange(50, 167)).toEqual([
      1,
      "ellipsis",
      49,
      50,
      51,
      "ellipsis",
      167,
    ]);
  });

  it("uses leading ellipsis near the end of large datasets", () => {
    expect(generatePaginationRange(167, 167)).toEqual([
      1,
      "ellipsis",
      163,
      164,
      165,
      166,
      167,
    ]);
    expect(generatePaginationRange(165, 167)).toEqual([
      1,
      "ellipsis",
      163,
      164,
      165,
      166,
      167,
    ]);
  });

  it("never inserts an ellipsis in place of a single missing page number", () => {
    // At page 4 of 8: left side is 1 2 3 4 5 ... 8 (no ellipsis between 1 and 3)
    const range = generatePaginationRange(4, 8);
    expect(range).toEqual([1, 2, 3, 4, 5, "ellipsis", 8]);
  });

  it("clamps arbitrary page numbers into [1, totalPages]", () => {
    expect(clampPageNumber(0, 10)).toBe(1);
    expect(clampPageNumber(-5, 10)).toBe(1);
    expect(clampPageNumber(4, 10)).toBe(4);
    expect(clampPageNumber(999, 10)).toBe(10);
  });

  it("paginates items accurately with 5 / 10 / 20 page sizes and clamps out-of-range pages", () => {
    const items = Array.from({ length: 12 }, (_, i) => `run-${i + 1}`);

    const page1 = paginateItems(items, 1, 5);
    expect(page1.page).toBe(1);
    expect(page1.totalPages).toBe(3);
    expect(page1.items).toEqual(["run-1", "run-2", "run-3", "run-4", "run-5"]);

    const page3 = paginateItems(items, 3, 5);
    expect(page3.page).toBe(3);
    expect(page3.items).toEqual(["run-11", "run-12"]);

    // Switching pageSize from 5 -> 10 while on page 3 clamps cleanly to page 2
    const resized = paginateItems(items, 3, 10);
    expect(resized.page).toBe(2);
    expect(resized.totalPages).toBe(2);
    expect(resized.items).toEqual(["run-11", "run-12"]);

    // Empty array returns page 1 of 1 with []
    const empty = paginateItems([], 2, 5);
    expect(empty).toEqual({
      items: [],
      page: 1,
      pageSize: 5,
      totalItems: 0,
      totalPages: 1,
    });
  });
});
