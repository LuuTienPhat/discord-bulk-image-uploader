export type PaginationToken = number | "ellipsis";

export function clampPageNumber(page: number, totalPages: number): number {
  const safeTotal = Math.max(1, Math.floor(totalPages || 1));
  const safePage = Math.floor(page || 1);
  return Math.min(safeTotal, Math.max(1, safePage));
}

/**
 * Generates a compact, enterprise-standard sliding-window page range
 * (inspired by MUI usePagination / Shadcn / Ant Design):
 * - Always includes first page (1) and last page (totalPages)
 * - Shows `siblingCount` neighbors around current page (default 1)
 * - Never renders an ellipsis when only a single page sits between boundaries
 */
export function generatePaginationRange(
  currentPage: number,
  totalPages: number,
  siblingCount = 1,
): PaginationToken[] {
  const total = Math.max(1, Math.floor(totalPages || 1));
  if (total === 1) return [1];

  const current = clampPageNumber(currentPage, total);
  // First + Last + Current + 2*siblings + 2 boundary ellipses
  const maxVisibleWithoutEllipsis = siblingCount * 2 + 5;
  if (total <= maxVisibleWithoutEllipsis) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }

  const leftSibling = Math.max(current - siblingCount, 1);
  const rightSibling = Math.min(current + siblingCount, total);

  const showLeftEllipsis = leftSibling > 3;
  const showRightEllipsis = rightSibling < total - 2;

  if (!showLeftEllipsis && showRightEllipsis) {
    const leftCount = 3 + siblingCount * 2;
    const leftRange = Array.from({ length: leftCount }, (_, idx) => idx + 1);
    return [...leftRange, "ellipsis", total];
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    const rightCount = 3 + siblingCount * 2;
    const start = total - rightCount + 1;
    const rightRange = Array.from({ length: rightCount }, (_, idx) => start + idx);
    return [1, "ellipsis", ...rightRange];
  }

  const middleRange = Array.from(
    { length: rightSibling - leftSibling + 1 },
    (_, idx) => leftSibling + idx,
  );
  return [1, "ellipsis", ...middleRange, "ellipsis", total];
}

export interface PaginatedSlice<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
): PaginatedSlice<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize || 5));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = clampPageNumber(page, totalPages);
  const start = (safePage - 1) * safePageSize;

  return {
    items: items.slice(start, start + safePageSize),
    page: safePage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
  };
}
