"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowUp,
  Check,
  Folder,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  X,
} from "lucide-react";
import { FolderBrowseResult } from "@/lib/types";
import { Locale, MESSAGES } from "@/lib/client/i18n";
import { formatNumber } from "@/lib/client/format";

interface FolderBrowserModalProps {
  locale: Locale;
  open: boolean;
  initialPath: string;
  onClose: () => void;
  onSelect: (folderPath: string) => void;
}

export function FolderBrowserModal({
  locale,
  open,
  initialPath,
  onClose,
  onSelect,
}: FolderBrowserModalProps) {
  const [data, setData] = useState<FolderBrowseResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState(initialPath);
  const t = MESSAGES[locale];

  const loadPath = useCallback(async (target?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = target ? `?path=${encodeURIComponent(target)}` : "";
      const res = await fetch(`/api/folders/browse${qs}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Unable to read folder.");
      }
      setData(json as FolderBrowseResult);
      setManualInput((json as FolderBrowseResult).currentPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Folder browse error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadPath(initialPath || undefined);
    }
  }, [open, initialPath, loadPath]);

  if (!open) return null;

  return (
    <div
      data-testid="folder-browser-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t.modalTitle}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#2e3240] dark:bg-[#1b1d24]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-[#2e3240]">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="h-5 w-5 text-[#5865F2]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-[#232630] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drives & Path Bar */}
        <div className="space-y-2.5 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-[#2e3240] dark:bg-[#16181f]">
          {data && data.drives.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {t.drivesLabel}
              </span>
              {data.drives.map((drive) => (
                <button
                  key={drive}
                  type="button"
                  onClick={() => void loadPath(drive)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
                >
                  <HardDrive className="h-3 w-3" />
                  {drive}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadPath(manualInput);
            }}
            className="flex gap-2"
          >
            <button
              type="button"
              disabled={!data?.parentPath || loading}
              onClick={() => data?.parentPath && void loadPath(data.parentPath)}
              title={t.parentFolderTitle}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder={t.folderPlaceholder}
              className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 outline-none focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-slate-200 px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-300 dark:bg-[#2a2e3d] dark:text-slate-100 dark:hover:bg-[#353a4d]"
            >
              {t.openButton}
            </button>
          </form>
        </div>

        {/* Directory List */}
        <div className="min-h-[280px] flex-1 overflow-y-auto p-3">
          {loading ? (
            <div className="flex h-56 items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-[#5865F2]" />
              <span>{t.loadingFolders}</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          ) : data && data.directories.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-1.5 text-center text-xs text-slate-500 dark:text-slate-400">
              <Folder className="h-8 w-8 opacity-40" />
              <p>{t.noSubfolders}</p>
              {data.imageCountInCurrent > 0 && (
                <p className="font-medium text-emerald-600 dark:text-emerald-400">
                  {t.currentFolderHasPrefix}{" "}
                  {formatNumber(data.imageCountInCurrent, locale)}{" "}
                  {t.imagesUnit}!
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {data?.directories.map((dir) => (
                <button
                  key={dir.path}
                  type="button"
                  onClick={() => void loadPath(dir.path)}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-transparent bg-slate-50/70 px-3 py-2.5 text-left transition hover:border-[#5865F2]/40 hover:bg-[#5865F2]/10 dark:bg-[#232630]/60 dark:hover:bg-[#5865F2]/15"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Folder className="h-4 w-4 shrink-0 text-amber-500" />
                    <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                      {dir.name}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {dir.imageCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#5865F2]/15 px-2 py-0.5 text-[11px] font-semibold text-[#5865F2] dark:text-indigo-300">
                        <ImageIcon className="h-3 w-3" />
                        {formatNumber(dir.imageCount, locale)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-[#2e3240] dark:bg-[#16181f]">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {t.imagesInCurrentFolder}{" "}
            <strong className="text-slate-900 dark:text-white">
              {formatNumber(data?.imageCountInCurrent ?? 0, locale)}
            </strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="folder-browser-cancel"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:border-[#2e3240] dark:text-slate-300 dark:hover:bg-[#232630]"
            >
              {t.cancelButton}
            </button>
            <button
              type="button"
              disabled={!data?.currentPath}
              onClick={() => {
                if (data?.currentPath) {
                  onSelect(data.currentPath);
                  onClose();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#4752c4] disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5" />
              {t.selectThisFolder}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
