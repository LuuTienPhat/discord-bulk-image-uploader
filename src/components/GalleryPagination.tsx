"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  MoreHorizontal,
} from "lucide-react";
import { Locale, MESSAGES } from "@/lib/client/i18n";
import { formatNumber } from "@/lib/client/format";
import {
  clampPageNumber,
  generatePaginationRange,
} from "@/lib/client/pagination";
import { sanitizeNumericDraft } from "@/lib/client/number-input";

interface GalleryPaginationProps {
  locale: Locale;
  currentPage: number;
  totalPages: number;
  visibleCount: number;
  totalFiltered: number;
  onPageChange: (page: number) => void;
  itemUnitLabel?: string;
  testIdPrefix?: string;
  jumpInputId?: string;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (pageSize: number) => void;
}

const JUMP_DEBOUNCE_MS = 450;

export function GalleryPagination({
  locale,
  currentPage,
  totalPages,
  visibleCount,
  totalFiltered,
  onPageChange,
  itemUnitLabel,
  testIdPrefix = "pagination",
  jumpInputId = "gallery-page-jump",
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
}: GalleryPaginationProps) {
  const t = MESSAGES[locale];
  const unit = itemUnitLabel ?? t.imagesUnit;
  const [jumpDraft, setJumpDraft] = useState(String(currentPage));
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setJumpDraft(String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const clearPendingJump = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  };

  const navigateTo = (page: number) => {
    clearPendingJump();
    const clamped = clampPageNumber(page, totalPages);
    setJumpDraft(String(clamped));
    if (clamped !== currentPage) {
      onPageChange(clamped);
    }
  };

  const range = generatePaginationRange(currentPage, totalPages, 1);
  const allPages = Array.from({ length: totalPages }, (_, idx) => idx + 1);

  return (
    <div className="space-y-3 border-t border-slate-200 pt-3.5 text-xs text-slate-600 dark:border-[#2a2d3a] dark:text-slate-300">
      {/* Top Row: Contextual Summary + Optional Page Size + Vertical Combobox & Direct Jump Input */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>
          {t.paginationShowing}{" "}
          <strong className="text-slate-900 dark:text-white">
            {formatNumber(visibleCount, locale)}
          </strong>{" "}
          /{" "}
          <strong className="text-slate-900 dark:text-white">
            {formatNumber(totalFiltered, locale)}
          </strong>{" "}
          {unit} · {t.paginationPage}{" "}
          <strong
            data-testid={`${testIdPrefix}-current-summary`}
            className="text-slate-900 dark:text-white"
          >
            {currentPage}/{totalPages}
          </strong>
        </span>

        {/* Page Size + Vertical Page Combobox + Direct Numeric Jump */}
        <div className="flex flex-wrap items-center gap-3">
          {pageSizeOptions &&
            pageSizeOptions.length > 0 &&
            typeof pageSize === "number" &&
            onPageSizeChange && (
              <label className="inline-flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t.paginationPerPageLabel}
                </span>
                <select
                  data-testid={`${testIdPrefix}-page-size`}
                  aria-label={t.paginationPerPageLabel}
                  value={pageSize}
                  onChange={(e) => {
                    clearPendingJump();
                    onPageSizeChange(Number(e.target.value));
                  }}
                  className="h-8 rounded-lg border border-slate-300 bg-slate-50 px-2 font-mono text-xs font-semibold text-slate-800 outline-none transition focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
                >
                  {pageSizeOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            )}

          {/* Vertical Combobox listing every page */}
          <label className="inline-flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.paginationSelectLabel}
            </span>
            <select
              data-testid={`${testIdPrefix}-combobox`}
              aria-label={t.paginationSelectLabel}
              value={currentPage}
              onChange={(e) => navigateTo(Number(e.target.value))}
              className="h-8 rounded-lg border border-slate-300 bg-slate-50 px-2 font-mono text-xs font-semibold text-slate-800 outline-none transition focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
            >
              {allPages.map((p) => (
                <option key={p} value={p}>
                  {t.paginationPage} {p}
                </option>
              ))}
            </select>
          </label>

          {/* Direct Page Jumper (auto-navigates on 450ms debounce or immediate Enter) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = Number.parseInt(jumpDraft, 10);
              if (Number.isFinite(parsed) && parsed >= 1) {
                navigateTo(parsed);
              } else {
                setJumpDraft(String(currentPage));
              }
            }}
            className="inline-flex items-center gap-1.5"
          >
            <label
              htmlFor={jumpInputId}
              className="text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              {t.paginationJumpLabel}
            </label>
            <input
              id={jumpInputId}
              type="text"
              inputMode="numeric"
              data-testid={`${testIdPrefix}-jump-input`}
              aria-label={t.paginationJumpLabel}
              placeholder={t.paginationJumpPlaceholder}
              value={jumpDraft}
              onChange={(e) => {
                clearPendingJump();
                const sanitized = sanitizeNumericDraft(e.target.value, {
                  min: 1,
                  max: totalPages,
                });
                setJumpDraft(sanitized.draft);
                if (
                  sanitized.value !== null &&
                  sanitized.value !== currentPage
                ) {
                  const targetPage = sanitized.value;
                  debounceRef.current = setTimeout(() => {
                    onPageChange(targetPage);
                  }, JUMP_DEBOUNCE_MS);
                }
              }}
              onBlur={() => {
                clearPendingJump();
                const parsed = Number.parseInt(jumpDraft, 10);
                if (Number.isFinite(parsed) && parsed >= 1) {
                  navigateTo(parsed);
                } else {
                  setJumpDraft(String(currentPage));
                }
              }}
              className="h-8 w-16 rounded-lg border border-slate-300 bg-slate-50 px-2 text-center font-mono text-xs font-semibold text-slate-900 outline-none transition focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
            />
            <span className="font-mono text-[11px] text-slate-400">
              / {totalPages}
            </span>
          </form>
        </div>
      </div>

      {/* Bottom Row: Horizontal Page Strip (First / Prev / 1 2 3 ... N / Next / Last) */}
      <nav
        aria-label={t.paginationNavAria}
        data-testid={`${testIdPrefix}-horizontal`}
        className="flex flex-wrap items-center justify-center gap-1"
      >
        <button
          type="button"
          data-testid={`${testIdPrefix}-first`}
          aria-label={t.paginationFirstAria}
          title={t.paginationFirstAria}
          disabled={currentPage <= 1}
          onClick={() => navigateTo(1)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300 dark:hover:bg-[#2d3140]"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          data-testid={`${testIdPrefix}-prev`}
          aria-label={t.paginationPrevAria}
          title={t.paginationPrevAria}
          disabled={currentPage <= 1}
          onClick={() => navigateTo(currentPage - 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:bg-[#2d3140]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t.paginationPrev}</span>
        </button>

        <div className="flex flex-wrap items-center gap-1 px-1">
          {range.map((token, idx) => {
            if (token === "ellipsis") {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 items-center justify-center text-slate-400 dark:text-slate-500"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </span>
              );
            }

            const isActive = token === currentPage;
            return (
              <button
                key={token}
                type="button"
                data-testid={`${testIdPrefix}-page-${token}`}
                aria-current={isActive ? "page" : undefined}
                onClick={() => navigateTo(token)}
                className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 font-mono text-xs font-bold transition ${
                  isActive
                    ? "bg-[#5865F2] text-white shadow-sm shadow-[#5865F2]/30"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-[#5865F2]/50 hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:border-[#5865F2]/60 dark:hover:text-indigo-300"
                }`}
              >
                {token}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid={`${testIdPrefix}-next`}
          aria-label={t.paginationNextAria}
          title={t.paginationNextAria}
          disabled={currentPage >= totalPages}
          onClick={() => navigateTo(currentPage + 1)}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:bg-[#2d3140]"
        >
          <span className="hidden sm:inline">{t.paginationNext}</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          data-testid={`${testIdPrefix}-last`}
          aria-label={t.paginationLastAria}
          title={t.paginationLastAria}
          disabled={currentPage >= totalPages}
          onClick={() => navigateTo(totalPages)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300 dark:hover:bg-[#2d3140]"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </button>
      </nav>
    </div>
  );
}
