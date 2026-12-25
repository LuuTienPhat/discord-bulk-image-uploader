"use client";

import {
  CheckCircle2,
  Download,
  ExternalLink,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { AppUpdateState } from "@/lib/types";
import { Locale, MESSAGES } from "@/lib/client/i18n";

interface UpdateBannerProps {
  locale: Locale;
  updateState: AppUpdateState;
  dismissed: boolean;
  isRestartBlocked: boolean;
  onDismiss: () => void;
  onDownload: () => void;
  onInstall: () => void;
}

export function UpdateBanner({
  locale,
  updateState,
  dismissed,
  isRestartBlocked,
  onDismiss,
  onDownload,
  onInstall,
}: UpdateBannerProps) {
  const t = MESSAGES[locale];

  const visible =
    updateState.status === "downloading" ||
    updateState.status === "downloaded" ||
    (updateState.status === "available" && !dismissed);

  if (!visible) return null;

  return (
    <div
      data-testid="update-banner"
      className="border-b border-[#5865F2]/30 bg-[#5865F2]/10 px-4 py-2 text-xs text-slate-800 dark:bg-[#5865F2]/15 dark:text-indigo-100"
    >
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2.5 lg:px-2">
        <div className="flex min-w-0 items-center gap-2 font-medium">
          {updateState.status === "downloaded" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
          ) : (
            <Sparkles className="h-4 w-4 shrink-0 text-[#5865F2]" />
          )}

          {updateState.status === "available" && (
            <span>
              {t.settingsStatusAvailable}{" "}
              <strong className="font-mono">v{updateState.latestVersion}</strong>
            </span>
          )}

          {updateState.status === "downloading" && (
            <span className="flex items-center gap-2">
              <span>{t.settingsStatusDownloading}</span>
              <strong className="font-mono">
                {Math.round(updateState.percent)}%
              </strong>
            </span>
          )}

          {updateState.status === "downloaded" && (
            <span>
              {t.settingsStatusDownloaded}{" "}
              <strong className="font-mono">v{updateState.latestVersion}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {updateState.status === "available" &&
            (updateState.canAutoInstall ? (
              <button
                type="button"
                onClick={onDownload}
                className="inline-flex items-center gap-1 rounded-lg bg-[#5865F2] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-[#4752C4]"
              >
                <Download className="h-3.5 w-3.5" />
                {t.settingsDownloadUpdateButton}
              </button>
            ) : (
              updateState.releaseUrl && (
                <a
                  href={updateState.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#5865F2] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-[#4752C4]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t.settingsOpenReleaseButton}
                </a>
              )
            ))}

          {updateState.status === "downloaded" && (
            <button
              type="button"
              disabled={isRestartBlocked}
              title={isRestartBlocked ? t.settingsUpdateBlockedByJob : undefined}
              onClick={onInstall}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.settingsRestartInstallButton}
            </button>
          )}

          {updateState.status === "available" && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t.settingsUpdateLaterButton}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
