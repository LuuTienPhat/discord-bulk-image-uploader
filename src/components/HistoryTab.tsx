"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  Download,
  FileText,
  FlaskConical,
  Folder,
  Hash,
} from "lucide-react";
import { RunHistoryRecord } from "@/lib/types";
import { formatDateTime } from "@/lib/client/format";
import { Locale, MESSAGES } from "@/lib/client/i18n";
import { paginateItems } from "@/lib/client/pagination";
import { GalleryPagination } from "@/components/GalleryPagination";
import { HistoryLogModal } from "@/components/HistoryLogModal";

interface HistoryTabProps {
  locale: Locale;
  history: RunHistoryRecord[];
  pageSize: 5 | 10 | 20;
  onPageSizeChange: (next: 5 | 10 | 20) => void;
}

const HISTORY_PAGE_SIZE_OPTIONS = [5, 10, 20];

export function HistoryTab({
  locale,
  history,
  pageSize,
  onPageSizeChange,
}: HistoryTabProps) {
  const t = MESSAGES[locale];
  const [page, setPage] = useState(1);
  const [viewingRecord, setViewingRecord] = useState<RunHistoryRecord | null>(
    null,
  );

  // Reset to page 1 automatically when a newer run appears at the top of history
  const newestId = history[0]?.id ?? "";
  useEffect(() => {
    setPage(1);
  }, [newestId]);

  if (history.length === 0) {
    return (
      <div
        data-testid="history-list"
        className="flex h-52 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500 dark:border-[#2e3240] dark:text-slate-400"
      >
        <Clock className="h-8 w-8 opacity-40" />
        <p>{t.noHistoryYet}</p>
      </div>
    );
  }

  const paged = paginateItems(history, page, pageSize);

  return (
    <div className="space-y-4">
      <div data-testid="history-list" className="space-y-2.5">
        {paged.items.map((item) => (
          <div
            key={item.id}
            data-testid="history-item"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-[#2a2d3a] dark:bg-[#14161c]"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    item.status === "completed" && item.failedImages === 0
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : item.status === "cancelled"
                        ? "bg-slate-500/15 text-slate-700 dark:text-slate-300"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {item.status === "completed"
                    ? t.historyStatusCompleted
                    : item.status === "cancelled"
                      ? t.historyStatusCancelled
                      : t.historyStatusError}
                </span>

                {item.dryRun && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <FlaskConical className="h-3 w-3" />
                    Dry-Run
                  </span>
                )}

                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-white">
                  <Folder className="h-3.5 w-3.5 text-amber-500" />
                  {item.folderName}
                </span>

                <span className="inline-flex items-center gap-0.5 text-xs text-[#5865F2] dark:text-indigo-300">
                  <Hash className="h-3.5 w-3.5" />
                  {item.channelName}
                </span>
              </div>

              <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {item.folderPath}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {formatDateTime(item.startedAt, locale)} →{" "}
                {formatDateTime(item.finishedAt, locale)}
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right text-xs">
                <p className="font-bold text-emerald-600 dark:text-emerald-400">
                  {item.uploadedImages}/{item.totalImages} {t.historySucceeded}
                </p>
                {item.failedImages > 0 && (
                  <p className="font-semibold text-rose-600 dark:text-rose-400">
                    {item.failedImages} {t.historyFailed}
                  </p>
                )}
                {item.oversizedImages > 0 && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    {item.oversizedImages} {t.historyOversized}
                  </p>
                )}
              </div>

              {item.logFileName && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="view-history-log-button"
                    onClick={() => setViewingRecord(item)}
                    title={t.historyViewLogTitle}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#5865F2]/35 bg-[#5865F2]/10 px-3 py-1.5 text-xs font-semibold text-[#5865F2] transition hover:bg-[#5865F2] hover:text-white dark:text-indigo-300 dark:hover:bg-[#5865F2] dark:hover:text-white"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {t.historyViewLogButton}
                  </button>
                  <a
                    href={`/api/history/${encodeURIComponent(item.logFileName)}`}
                    download={item.logFileName}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .log
                  </a>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Same 3-Part Pagination as Image Gallery + Per-Page Selector (5 / 10 / 20) */}
      <GalleryPagination
        locale={locale}
        currentPage={paged.page}
        totalPages={paged.totalPages}
        visibleCount={paged.items.length}
        totalFiltered={paged.totalItems}
        itemUnitLabel={t.historyRecordsUnit}
        testIdPrefix="history-pagination"
        jumpInputId="history-page-jump"
        pageSize={pageSize}
        pageSizeOptions={HISTORY_PAGE_SIZE_OPTIONS}
        onPageSizeChange={(nextSize) => {
          const normalized: 5 | 10 | 20 =
            nextSize === 10 || nextSize === 20 ? nextSize : 5;
          onPageSizeChange(normalized);
          setPage(1);
        }}
        onPageChange={setPage}
      />

      <HistoryLogModal
        locale={locale}
        record={viewingRecord}
        onClose={() => setViewingRecord(null)}
      />
    </div>
  );
}
