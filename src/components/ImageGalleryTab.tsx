"use client";

import { useState } from "react";
import { Image as ImageIcon, Loader2, Search, X } from "lucide-react";
import { FolderScanPage, ImageFileStatus, ImageItem } from "@/lib/types";
import { buildThumbnailUrl, formatBytes } from "@/lib/client/format";
import { Locale, MESSAGES } from "@/lib/client/i18n";
import {
  GALLERY_GRID_CLASS,
  GALLERY_PAGE_SIZE_OPTIONS,
  GalleryDensity,
  GalleryPageSize,
} from "@/lib/client/gallery-prefs";
import { GalleryPagination } from "@/components/GalleryPagination";

interface ImageGalleryTabProps {
  locale: Locale;
  scanPage: FolderScanPage | null;
  liveStatuses?: Record<string, ImageFileStatus>;
  loading: boolean;
  statusFilter: "all" | ImageFileStatus;
  searchQuery: string;
  pageSize: GalleryPageSize;
  density: GalleryDensity;
  onStatusFilterChange: (next: "all" | ImageFileStatus) => void;
  onSearchQueryChange: (q: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (next: GalleryPageSize) => void;
  onDensityChange: (next: GalleryDensity) => void;
}

const BADGE_CLASS: Record<ImageFileStatus, string> = {
  pending: "bg-slate-800/80 text-slate-100",
  uploading: "bg-[#5865F2] text-white",
  uploaded: "bg-emerald-600/90 text-white",
  failed: "bg-rose-600/90 text-white",
  oversized: "bg-amber-500/95 text-slate-950",
};

export function ImageGalleryTab({
  locale,
  scanPage,
  liveStatuses,
  loading,
  statusFilter,
  searchQuery,
  pageSize,
  density,
  onStatusFilterChange,
  onSearchQueryChange,
  onPageChange,
  onPageSizeChange,
  onDensityChange,
}: ImageGalleryTabProps) {
  const [lightboxItem, setLightboxItem] = useState<ImageItem | null>(null);
  const t = MESSAGES[locale];

  const filterOptions: Array<{
    id: "all" | ImageFileStatus;
    label: string;
  }> = [
    { id: "all", label: t.filterAll },
    { id: "pending", label: t.filterPending },
    { id: "uploaded", label: t.filterUploaded },
    { id: "failed", label: t.filterFailed },
    { id: "oversized", label: t.filterOversized },
  ];

  const badgeLabels: Record<ImageFileStatus, string> = {
    pending: t.badgePending,
    uploading: t.badgeUploading,
    uploaded: t.badgeUploaded,
    failed: t.badgeFailed,
    oversized: t.badgeOversized,
  };

  const densityOptions: Array<{ id: GalleryDensity; label: string }> = [
    { id: "compact", label: t.galleryDensityCompact },
    { id: "standard", label: t.galleryDensityStandard },
    { id: "large", label: t.galleryDensityLarge },
  ];

  const folderPath = scanPage?.summary.folderPath ?? "";

  return (
    <div className="space-y-4">
      {/* Filter + Display Config + Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`filter-status-${opt.id}`}
              onClick={() => onStatusFilterChange(opt.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === opt.id
                  ? "bg-[#5865F2] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#232630] dark:text-slate-300 dark:hover:bg-[#2c303e]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Density Segmented Toggle (Compact / Standard / Large) */}
          <div className="flex items-center gap-1.5">
            <span className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:inline">
              {t.galleryDensityLabel}
            </span>
            <div
              role="group"
              aria-label={t.galleryDensityLabel}
              className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-[#2e3240] dark:bg-[#111216]"
            >
              {densityOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`gallery-density-${opt.id}`}
                  aria-pressed={density === opt.id}
                  onClick={() => onDensityChange(opt.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                    density === opt.id
                      ? "bg-[#5865F2] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Top Per-Page Selector (12 / 24 / 36 / 48) */}
          <label className="inline-flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t.paginationPerPageLabel}
            </span>
            <select
              data-testid="gallery-page-size-select"
              aria-label={t.paginationPerPageLabel}
              value={pageSize}
              onChange={(e) =>
                onPageSizeChange(Number(e.target.value) as GalleryPageSize)
              }
              className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-2 font-mono text-xs font-semibold text-slate-800 outline-none transition focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
            >
              {GALLERY_PAGE_SIZE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          {/* Search Input */}
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={t.searchFilenamePlaceholder}
              className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Grid Content */}
      {loading ? (
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#5865F2]" />
          <span>{t.loadingImages}</span>
        </div>
      ) : !scanPage ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500 dark:border-[#2e3240] dark:text-slate-400">
          <ImageIcon className="h-10 w-10 opacity-40" />
          <p className="font-semibold text-slate-700 dark:text-slate-200">
            {t.noFolderSelectedTitle}
          </p>
          <p>{t.noFolderSelectedDesc}</p>
        </div>
      ) : scanPage.items.length === 0 ? (
        <div className="flex h-52 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500 dark:border-[#2e3240] dark:text-slate-400">
          <ImageIcon className="h-8 w-8 opacity-40" />
          <p>{t.noMatchingImages}</p>
        </div>
      ) : (
        <>
          <div
            data-testid="gallery-grid"
            data-density={density}
            className={GALLERY_GRID_CLASS[density]}
          >
            {scanPage.items.map((item) => {
              const effectiveStatus =
                item.status === "oversized"
                  ? "oversized"
                  : (liveStatuses?.[item.name] ?? item.status);
              // Use the actual disk location flag (item.inUploadedFolder) instead of guessing
              // from statusFilter so images uploaded with moveToUploaded=false render reliably!
              const thumbUrl = buildThumbnailUrl(
                folderPath,
                item.name,
                Boolean(item.inUploadedFolder),
              );
              return (
                <button
                  key={`${item.inUploadedFolder ? "up:" : "root:"}${item.name}`}
                  type="button"
                  onClick={() =>
                    setLightboxItem({ ...item, status: effectiveStatus })
                  }
                  className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition hover:-translate-y-0.5 hover:border-[#5865F2]/60 hover:shadow-md dark:border-[#2e3240] dark:bg-[#14161c]"
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-slate-200/60 dark:bg-[#0e0f13]">
                    <img
                      src={thumbUrl}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span
                      className={`absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold shadow-xs ${BADGE_CLASS[effectiveStatus]}`}
                    >
                      {badgeLabels[effectiveStatus]}
                    </span>
                  </div>
                  <div
                    className={
                      density === "compact"
                        ? "w-full px-1.5 py-1"
                        : "w-full px-2 py-1.5"
                    }
                  >
                    <p
                      className="truncate text-[11px] font-medium text-slate-800 dark:text-slate-200"
                      title={item.name}
                    >
                      {item.name}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {formatBytes(item.sizeBytes)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Enhanced 3-Part Pagination (Horizontal Strip + Vertical Combobox + Auto-Jump Input + Per-Page Selector) */}
          <GalleryPagination
            locale={locale}
            currentPage={scanPage.page}
            totalPages={scanPage.totalPages}
            visibleCount={scanPage.items.length}
            totalFiltered={scanPage.totalFiltered}
            pageSize={pageSize}
            pageSizeOptions={[...GALLERY_PAGE_SIZE_OPTIONS]}
            onPageSizeChange={(next) =>
              onPageSizeChange(next as GalleryPageSize)
            }
            onPageChange={onPageChange}
          />
        </>
      )}

      {/* Lightbox Modal */}
      {lightboxItem && folderPath && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#16181f] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-2.5 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {lightboxItem.name}
                </p>
                <p className="text-xs text-slate-400">
                  {formatBytes(lightboxItem.sizeBytes)} · {t.lightboxStatusPrefix}{" "}
                  {badgeLabels[lightboxItem.status]}
                </p>
              </div>
              <button
                type="button"
                data-testid="lightbox-close-button"
                onClick={() => setLightboxItem(null)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center bg-black/40 p-3">
              <img
                data-testid="lightbox-image"
                src={buildThumbnailUrl(
                  folderPath,
                  lightboxItem.name,
                  Boolean(lightboxItem.inUploadedFolder),
                )}
                alt={lightboxItem.name}
                className="max-h-[70vh] max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
