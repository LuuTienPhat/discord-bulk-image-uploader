"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Gauge,
  Hourglass,
  Layers,
  Power,
  X,
  XCircle,
} from "lucide-react";
import {
  FolderScanSummary,
  PostUploadAction,
  UploadJobSnapshot,
} from "@/lib/types";
import { formatEta, formatNumber } from "@/lib/client/format";
import { Locale, MESSAGES } from "@/lib/client/i18n";

interface ProgressOverviewProps {
  locale: Locale;
  snapshot: UploadJobSnapshot;
  scanSummary: FolderScanSummary | null;
  onCancelPowerAction: () => void;
}

const STATUS_STYLE: Record<UploadJobSnapshot["status"], string> = {
  idle: "border-slate-300 bg-slate-100 text-slate-700 dark:border-[#343848] dark:bg-[#232630] dark:text-slate-300",
  running:
    "border-[#5865F2]/40 bg-[#5865F2]/15 text-[#5865F2] dark:text-indigo-300",
  paused:
    "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  stopping:
    "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300",
  completed:
    "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  cancelled:
    "border-slate-400/40 bg-slate-500/15 text-slate-700 dark:text-slate-300",
  error: "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

export function ProgressOverview({
  locale,
  snapshot,
  scanSummary,
  onCancelPowerAction,
}: ProgressOverviewProps) {
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [powerCountdownSec, setPowerCountdownSec] = useState<number>(0);
  const t = MESSAGES[locale];

  useEffect(() => {
    if (snapshot.waitState.kind === "none" || snapshot.waitState.untilMs <= 0) {
      setCountdownSec(0);
      return;
    }

    const update = () => {
      const remain = Math.max(
        0,
        (snapshot.waitState.untilMs - Date.now()) / 1000,
      );
      setCountdownSec(remain);
    };
    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [snapshot.waitState]);

  useEffect(() => {
    const pState = snapshot.powerActionState;
    if (!pState || pState.status !== "countdown" || pState.untilMs <= 0) {
      setPowerCountdownSec(0);
      return;
    }

    const update = () => {
      const remain = Math.max(0, Math.ceil((pState.untilMs - Date.now()) / 1000));
      setPowerCountdownSec(remain);
    };
    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, [snapshot.powerActionState]);

  const statusLabels: Record<UploadJobSnapshot["status"], string> = {
    idle: t.statusIdle,
    running: t.statusRunning,
    paused: t.statusPaused,
    stopping: t.statusStopping,
    completed: t.statusCompleted,
    cancelled: t.statusCancelled,
    error: t.statusError,
  };

  const powerActionLabel = (action: PostUploadAction): string => {
    switch (action) {
      case "sleep":
        return t.powerActionSleep;
      case "hibernate":
        return t.powerActionHibernate;
      case "shutdown":
        return t.powerActionShutdown;
      default:
        return t.powerActionNone;
    }
  };

  const hasJob = snapshot.jobId !== null;
  const totalImages = hasJob
    ? snapshot.totalImages
    : (scanSummary?.pendingCount ?? 0);
  const uploadedImages = hasJob ? snapshot.uploadedImages : 0;
  const failedImages = hasJob ? snapshot.failedImages : 0;
  const oversizedImages = hasJob
    ? snapshot.oversizedImages
    : (scanSummary?.oversizedCount ?? 0);
  const remainingImages = hasJob
    ? snapshot.remainingImages
    : (scanSummary?.pendingCount ?? 0);

  const processed = uploadedImages + failedImages;
  const percent =
    totalImages > 0
      ? Math.min(100, Math.round((processed / totalImages) * 100))
      : snapshot.status === "completed"
        ? 100
        : 0;

  const pState = snapshot.powerActionState;
  const showPowerBanner =
    pState && pState.action !== "none" && pState.status !== "idle";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
      {/* Top row: status + percentage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            data-testid="job-status-badge"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${STATUS_STYLE[snapshot.status]}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                snapshot.status === "running"
                  ? "animate-ping bg-[#5865F2]"
                  : snapshot.status === "completed"
                    ? "bg-emerald-500"
                    : snapshot.status === "paused"
                      ? "bg-amber-500"
                      : snapshot.status === "error"
                        ? "bg-rose-500"
                        : "bg-slate-400"
              }`}
            />
            {statusLabels[snapshot.status]}
          </span>
          {hasJob && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.batchWord}{" "}
              <strong className="text-slate-900 dark:text-white">
                {snapshot.completedBatches}/{snapshot.totalBatches}
              </strong>
              {snapshot.config?.channelName && (
                <>
                  {" "}
                  · {t.channelWord}{" "}
                  <strong className="text-[#5865F2] dark:text-indigo-300">
                    #{snapshot.config.channelName}
                  </strong>
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-2">
          <span
            data-testid="progress-percent"
            className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white"
          >
            {percent}%
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ({formatNumber(processed, locale)}/
            {formatNumber(totalImages, locale)} {t.imagesUnit})
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-3.5 h-3.5 w-full overflow-hidden rounded-full bg-slate-100 p-0.5 dark:bg-[#111216]">
        <div
          data-testid="progress-bar-fill"
          style={{ width: `${percent}%` }}
          className={`h-full rounded-full transition-all duration-300 ${
            snapshot.status === "running"
              ? "progress-shimmer"
              : snapshot.status === "completed" && failedImages === 0
                ? "bg-emerald-500"
                : snapshot.status === "paused"
                  ? "bg-amber-500"
                  : failedImages > 0
                    ? "bg-rose-500"
                    : "bg-[#5865F2]"
          }`}
        />
      </div>

      {/* Live Wait / Rate-Limit Countdown Strip */}
      {snapshot.waitState.kind !== "none" && countdownSec > 0 && (
        <div
          data-testid="wait-countdown"
          className={`mt-3 flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium ${
            snapshot.waitState.kind === "rate_limit"
              ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              : snapshot.waitState.kind === "retry"
                ? "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Hourglass className="h-3.5 w-3.5 animate-spin" />
            {snapshot.waitState.kind === "rate_limit"
              ? t.waitRateLimitLabel
              : snapshot.waitState.kind === "retry"
                ? t.waitRetryLabel
                : t.waitDelayLabel}
          </span>
          <span className="font-mono font-bold tabular-nums">
            {t.countdownRemaining} {countdownSec.toFixed(1)}s
          </span>
        </div>
      )}

      {/* Post-Upload Power Action Countdown / Status Banner */}
      {showPowerBanner && (
        <div
          data-testid="power-action-banner"
          className={`mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            pState.status === "countdown"
              ? "border-rose-500/45 bg-rose-500/15 text-rose-800 dark:text-rose-200"
              : pState.status === "failed"
                ? "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : pState.status === "cancelled"
                  ? "border-slate-300 bg-slate-100 text-slate-700 dark:border-[#343848] dark:bg-[#232630] dark:text-slate-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
          }`}
        >
          <div className="flex items-center gap-2">
            <Power className="h-4 w-4 shrink-0" />
            <span>
              {pState.status === "countdown" && (
                <>
                  <strong>
                    {t.powerBannerCountdown
                      .replace("{action}", powerActionLabel(pState.action))
                      .replace("{seconds}", String(powerCountdownSec))}
                  </strong>
                  {pState.dryRun && (
                    <span className="ml-1.5 opacity-80">
                      {t.powerBannerDryRunTag}
                    </span>
                  )}
                </>
              )}
              {pState.status === "cancelled" && t.powerBannerCancelled}
              {pState.status === "simulated" &&
                t.powerBannerSimulated.replace(
                  "{action}",
                  powerActionLabel(pState.action),
                )}
              {pState.status === "executed" &&
                t.powerBannerExecuted.replace(
                  "{action}",
                  powerActionLabel(pState.action),
                )}
              {pState.status === "failed" &&
                `${t.powerBannerFailed} ${pState.message ?? ""}`}
            </span>
          </div>

          {pState.status === "countdown" && (
            <button
              type="button"
              data-testid="cancel-power-action-button"
              onClick={onCancelPowerAction}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700"
            >
              <X className="h-3.5 w-3.5" />
              {t.powerBannerCancelButton}
            </button>
          )}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-[#2a2d3a] dark:bg-[#232630]/60">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t.kpiUploadedTitle}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p
            data-testid="kpi-uploaded"
            className="mt-1 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400"
          >
            {formatNumber(uploadedImages, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {t.kpiUploadedSub}{" "}
            {formatNumber(scanSummary?.uploadedFolderCount ?? 0, locale)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-[#2a2d3a] dark:bg-[#232630]/60">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t.kpiRemainingTitle}</span>
            <Layers className="h-4 w-4 text-[#5865F2]" />
          </div>
          <p
            data-testid="kpi-remaining"
            className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white"
          >
            {formatNumber(remainingImages, locale)}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-3 w-3" />
            {t.kpiOversizedSub} {formatNumber(oversizedImages, locale)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-[#2a2d3a] dark:bg-[#232630]/60">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t.kpiFailedTitle}</span>
            <XCircle className="h-4 w-4 text-rose-500" />
          </div>
          <p
            data-testid="kpi-failed"
            className={`mt-1 text-xl font-bold tabular-nums ${
              failedImages > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {formatNumber(failedImages, locale)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {snapshot.failedBatches.length} {t.kpiFailedBatchesSub}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-[#2a2d3a] dark:bg-[#232630]/60">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{t.kpiSpeedTitle}</span>
            <Gauge className="h-4 w-4 text-sky-500" />
          </div>
          <p
            data-testid="kpi-speed"
            className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white"
          >
            {snapshot.imagesPerMinute > 0
              ? `${snapshot.imagesPerMinute} ${t.speedUnit}`
              : "—"}
          </p>
          <p
            data-testid="kpi-eta"
            className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400"
          >
            <Clock className="h-3 w-3" />
            {t.etaPrefix} {formatEta(snapshot.etaSeconds, locale)}
          </p>
        </div>
      </div>
    </section>
  );
}
