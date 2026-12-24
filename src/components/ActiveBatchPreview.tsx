"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  PauseCircle,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { UploadJobSnapshot } from "@/lib/types";
import { buildThumbnailUrl, formatBytes } from "@/lib/client/format";
import { Locale, MESSAGES } from "@/lib/client/i18n";

const PREVIEW_COLLAPSED_STORAGE_KEY = "discord-uploader-preview-collapsed";

interface ActiveBatchPreviewProps {
  locale: Locale;
  snapshot: UploadJobSnapshot;
  onRetryFailed: () => void;
  retrying: boolean;
}

export function ActiveBatchPreview({
  locale,
  snapshot,
  onRetryFailed,
  retrying,
}: ActiveBatchPreviewProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PREVIEW_COLLAPSED_STORAGE_KEY);
      if (saved === "true") {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PREVIEW_COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const batch = snapshot.currentBatch;
  const folderPath = snapshot.config?.folderPath ?? "";
  const t = MESSAGES[locale];

  // Strictly show live preview ONLY while actively running or paused —
  // closes completely when completed, stopped/cancelled, idle, or errored!
  const showLivePreview =
    (snapshot.status === "running" || snapshot.status === "paused") &&
    batch !== null &&
    batch.files.length > 0 &&
    folderPath.length > 0;

  const isJobActive =
    snapshot.status === "running" ||
    snapshot.status === "paused" ||
    snapshot.status === "stopping";

  const isPaused = snapshot.status === "paused";

  const failedBannerTitle = t.failedBannerTitle
    .replace("{batches}", String(snapshot.failedBatches.length))
    .replace("{images}", String(snapshot.failedImages));

  return (
    <div className="space-y-3">
      {/* Live Current Batch Thumbnail Strip (Collapsible to a Single Compact Bar) */}
      {showLivePreview && batch && (
        <section
          data-testid="active-batch-preview"
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]"
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-2 ${
              collapsed ? "" : "mb-3"
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#5865F2]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t.livePreviewTitle} #{batch.batchNumber}
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#232630] dark:text-slate-300">
                {batch.files.length} {t.imagesUnit} ·{" "}
                {formatBytes(batch.totalBytes)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                data-testid="active-batch-status-badge"
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isPaused
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : batch.status === "uploaded"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : batch.status === "failed"
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : batch.status === "retrying"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-[#5865F2]/15 text-[#5865F2] dark:text-indigo-300"
                }`}
              >
                {isPaused ? (
                  <>
                    <PauseCircle className="h-3.5 w-3.5" />
                    {t.batchStatusPaused}
                  </>
                ) : batch.status === "uploading" ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t.batchStatusUploading} ({t.batchAttemptLabel}{" "}
                    {batch.attempt}/{batch.maxAttempts})
                  </>
                ) : batch.status === "retrying" ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t.batchStatusRetrying} ({t.batchAttemptLabel}{" "}
                    {batch.attempt}/{batch.maxAttempts})
                  </>
                ) : batch.status === "uploaded" ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t.batchStatusUploaded}
                  </>
                ) : batch.status === "failed" ? (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    {t.batchStatusFailed}
                  </>
                ) : (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t.batchStatusUploading}
                  </>
                )}
              </span>

              {/* Collapse / Expand Icon Toggle */}
              <button
                type="button"
                data-testid="toggle-preview-collapse"
                aria-expanded={!collapsed}
                aria-label={
                  collapsed ? t.expandPreviewTitle : t.collapsePreviewTitle
                }
                title={
                  collapsed ? t.expandPreviewTitle : t.collapsePreviewTitle
                }
                onClick={toggleCollapsed}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300 dark:hover:text-indigo-300"
              >
                {collapsed ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {!collapsed && (
            <div
              data-testid="active-batch-thumbnails"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5"
            >
              {batch.files.map((file) => (
                <div
                  key={`${batch.batchNumber}-${file.name}`}
                  className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-[#2e3240] dark:bg-[#14161c]"
                >
                  <div className="relative aspect-square w-full overflow-hidden bg-slate-200/60 dark:bg-[#111216]">
                    <img
                      src={buildThumbnailUrl(folderPath, file.name)}
                      alt={file.name}
                      loading="eager"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    {!isPaused && batch.status === "uploading" && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                        <Loader2 className="h-6 w-6 animate-spin text-white" />
                      </div>
                    )}
                    {isPaused && batch.status !== "uploaded" && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <PauseCircle className="h-6 w-6 text-amber-300" />
                      </div>
                    )}
                    {batch.status === "uploaded" && (
                      <div className="absolute right-1.5 top-1.5 rounded-full bg-emerald-500 p-1 text-white shadow">
                        <CheckCircle2 className="h-3 w-3" />
                      </div>
                    )}
                    {batch.status === "failed" && (
                      <div className="absolute right-1.5 top-1.5 rounded-full bg-rose-500 p-1 text-white shadow">
                        <XCircle className="h-3 w-3" />
                      </div>
                    )}
                  </div>
                  <div className="px-2 py-1.5">
                    <p
                      className="truncate text-[11px] font-medium text-slate-800 dark:text-slate-200"
                      title={file.name}
                    >
                      {file.name}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {formatBytes(file.sizeBytes)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Failed Batches Callout with One-Click Retry */}
      {snapshot.failedBatches.length > 0 && (
        <section
          data-testid="failed-batches-banner"
          className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
              <div>
                <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                  {failedBannerTitle}
                </h3>
                <p className="mt-0.5 text-xs text-rose-600/90 dark:text-rose-300/80">
                  {snapshot.failedBatches[0]?.error || t.failedBannerFallbackDesc}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="retry-failed-button"
              disabled={isJobActive || retrying}
              onClick={onRetryFailed}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {retrying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              {t.retryFailedBannerButton}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
