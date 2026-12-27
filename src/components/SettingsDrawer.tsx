"use client";

import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FlaskConical,
  FolderOpen,
  HardDrive,
  KeyRound,
  Languages,
  Loader2,
  Moon,
  RefreshCw,
  RotateCcw,
  Settings,
  Sun,
  Timer,
  X,
} from "lucide-react";
import { AppUpdateState, UpdateMode } from "@/lib/types";
import { Locale, MESSAGES } from "@/lib/client/i18n";
import { formatBytes } from "@/lib/client/format";
import { NumericInput } from "@/components/NumericInput";

interface SettingsDrawerProps {
  locale: Locale;
  theme: "dark" | "light";
  open: boolean;
  onClose: () => void;
  onSelectLocale: (next: Locale) => void;
  onSelectTheme: (next: "dark" | "light") => void;
  // Updates
  updateState: AppUpdateState;
  updateMode: UpdateMode;
  autoCheckUpdates: boolean;
  isRestartBlocked: boolean;
  onUpdateModeChange: (mode: UpdateMode) => void;
  onAutoCheckUpdatesChange: (enabled: boolean) => void;
  onCheckUpdates: () => void;
  onDownloadUpdate: () => void;
  onInstallUpdate: () => void;
  // Safety & Dry-Run
  dryRun: boolean;
  globalMockMode: boolean;
  onToggleDryRun: (next: boolean) => void;
  powerCountdownSeconds: number;
  onPowerCountdownSecondsChange: (seconds: number) => void;
  onResetPowerCountdownSeconds: () => void;
  // Token & Storage
  tokenSource: "saved" | "none";
  isJobActive: boolean;
  onOpenTokenModal: () => void;
  dataDir: string;
  canOpenDataDir: boolean;
  onOpenDataDir: () => void;
}

export function SettingsDrawer({
  locale,
  theme,
  open,
  onClose,
  onSelectLocale,
  onSelectTheme,
  updateState,
  updateMode,
  autoCheckUpdates,
  isRestartBlocked,
  onUpdateModeChange,
  onAutoCheckUpdatesChange,
  onCheckUpdates,
  onDownloadUpdate,
  onInstallUpdate,
  dryRun,
  globalMockMode,
  onToggleDryRun,
  powerCountdownSeconds,
  onPowerCountdownSecondsChange,
  onResetPowerCountdownSeconds,
  tokenSource,
  isJobActive,
  onOpenTokenModal,
  dataDir,
  canOpenDataDir,
  onOpenDataDir,
}: SettingsDrawerProps) {
  const t = MESSAGES[locale];
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const isChecking = updateState.status === "checking";
  const isDownloading = updateState.status === "downloading";

  return (
    <div
      data-testid="settings-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsDrawerTitle}
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm transition-opacity"
      onClick={onClose}
    >
      <aside
        data-testid="settings-drawer"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-[#f4f5f8] shadow-2xl dark:border-[#2e3240] dark:bg-[#111216]"
      >
        {/* Sticky Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5 dark:border-[#2a2d3a] dark:bg-[#16181f]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#5865F2]/15 text-[#5865F2] dark:text-indigo-300">
              <Settings className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.settingsDrawerTitle}
            </h2>
          </div>

          <button
            type="button"
            data-testid="settings-drawer-close"
            onClick={onClose}
            aria-label={t.settingsDrawerCloseAria}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* 1. App Updates Section */}
          <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-[#5865F2]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white">
                {t.settingsSectionUpdatesTitle}
              </h3>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs dark:border-[#2a2d3a] dark:bg-[#14161c]">
              <span className="text-slate-500 dark:text-slate-400">
                {t.settingsCurrentVersionLabel}
              </span>
              <span
                data-testid="settings-current-version"
                className="font-mono font-bold text-slate-900 dark:text-white"
              >
                v{updateState.currentVersion}
              </span>
            </div>

            {/* Update Mode Radio Options (Mode 1: Ask / Mode 2: Auto-download) */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t.settingsUpdateModeLabel}
              </p>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition ${
                  updateMode === "ask"
                    ? "border-[#5865F2] bg-[#5865F2]/8 dark:bg-[#5865F2]/15"
                    : "border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-[#2a2d3a] dark:bg-[#14161c]"
                }`}
              >
                <input
                  type="radio"
                  name="update-mode"
                  data-testid="update-mode-ask"
                  checked={updateMode === "ask"}
                  onChange={() => onUpdateModeChange("ask")}
                  className="mt-0.5 h-4 w-4 accent-[#5865F2]"
                />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {t.settingsUpdateModeAskTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {t.settingsUpdateModeAskDesc}
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition ${
                  updateMode === "auto"
                    ? "border-[#5865F2] bg-[#5865F2]/8 dark:bg-[#5865F2]/15"
                    : "border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-[#2a2d3a] dark:bg-[#14161c]"
                }`}
              >
                <input
                  type="radio"
                  name="update-mode"
                  data-testid="update-mode-auto"
                  checked={updateMode === "auto"}
                  onChange={() => onUpdateModeChange("auto")}
                  className="mt-0.5 h-4 w-4 accent-[#5865F2]"
                />
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {t.settingsUpdateModeAutoTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {t.settingsUpdateModeAutoDesc}
                  </p>
                </div>
              </label>
            </div>

            {/* Auto-check on startup */}
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-xs dark:border-[#2a2d3a] dark:bg-[#14161c]">
              <input
                type="checkbox"
                data-testid="auto-check-updates-checkbox"
                checked={autoCheckUpdates}
                onChange={(e) => onAutoCheckUpdatesChange(e.target.checked)}
                className="h-4 w-4 rounded accent-[#5865F2]"
              />
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {t.settingsAutoCheckLabel}
              </span>
            </label>

            {/* Manual Check Button */}
            <button
              type="button"
              data-testid="check-updates-button"
              disabled={isChecking || isDownloading}
              onClick={onCheckUpdates}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-3 text-xs font-bold text-white shadow-xs transition hover:bg-[#4752C4] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isChecking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {isChecking
                ? t.settingsCheckingButton
                : t.settingsCheckNowButton}
            </button>

            {/* Live Update Status Box (hidden while idle or actively checking) */}
            {updateState.status !== "idle" &&
              updateState.status !== "checking" && (
              <div
                data-testid="update-status-box"
                className={`space-y-2.5 rounded-xl border p-3 text-xs ${
                  updateState.status === "error"
                    ? "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    : updateState.status === "available" ||
                        updateState.status === "downloading"
                      ? "border-[#5865F2]/35 bg-[#5865F2]/10 text-[#5865F2] dark:text-indigo-200"
                      : "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {updateState.status === "not-available" && (
                  <div className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{t.settingsStatusUpToDate}</span>
                  </div>
                )}

                {updateState.status === "available" && (
                  <>
                    <div className="font-bold">
                      {t.settingsStatusAvailable}:{" "}
                      <span className="font-mono">
                        v{updateState.latestVersion}
                      </span>
                    </div>
                    {updateState.canAutoInstall ? (
                      <button
                        type="button"
                        data-testid="download-update-button"
                        onClick={onDownloadUpdate}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#4752C4]"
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
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#4752C4]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          {t.settingsOpenReleaseButton}
                        </a>
                      )
                    )}
                  </>
                )}

                {updateState.status === "downloading" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-semibold">
                      <span>{t.settingsStatusDownloading}</span>
                      <span className="font-mono">
                        {Math.round(updateState.percent)}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-black/15 dark:bg-white/10">
                      <div
                        style={{
                          width: `${Math.min(100, Math.max(0, updateState.percent))}%`,
                        }}
                        className="h-full rounded-full bg-[#5865F2] transition-all duration-200"
                      />
                    </div>
                    {updateState.total > 0 && (
                      <p className="font-mono text-[11px] opacity-80">
                        {formatBytes(updateState.transferred)} /{" "}
                        {formatBytes(updateState.total)}
                        {updateState.bytesPerSecond > 0
                          ? ` · ${formatBytes(updateState.bytesPerSecond)}/s`
                          : ""}
                      </p>
                    )}
                  </div>
                )}

                {updateState.status === "downloaded" && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        {t.settingsStatusDownloaded} (v
                        {updateState.latestVersion})
                      </span>
                    </div>
                    {isRestartBlocked && (
                      <p className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{t.settingsUpdateBlockedByJob}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      data-testid="install-update-button"
                      disabled={isRestartBlocked}
                      onClick={onInstallUpdate}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {t.settingsRestartInstallButton}
                    </button>
                  </div>
                )}

                {updateState.status === "error" && (
                  <p>
                    <strong>{t.settingsStatusErrorPrefix}</strong>{" "}
                    {updateState.error}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* 2. Dry-Run & Safety Countdown Section */}
          <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-[#5865F2]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white">
                {t.settingsSectionSafetyTitle}
              </h3>
            </div>

            {/* Dry-Run Mode Toggle */}
            <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-[#2a2d3a] dark:bg-[#14161c]">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 dark:text-white">
                  {t.settingsDryRunLabel}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {globalMockMode
                    ? t.settingsDryRunLockedNote
                    : t.settingsDryRunDesc}
                </p>
              </div>
              <button
                type="button"
                data-testid="dry-run-toggle"
                role="switch"
                aria-checked={dryRun || globalMockMode}
                disabled={isJobActive || globalMockMode}
                onClick={() => onToggleDryRun(!dryRun)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-65 ${
                  dryRun || globalMockMode
                    ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "border-slate-200 bg-white text-slate-700 hover:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300"
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                {dryRun || globalMockMode ? t.dryRunLabelOn : t.dryRunLabelOff}
              </button>
            </div>

            {/* Post-Upload Safety Countdown (min 10s, default 60s + Reset) */}
            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-[#2a2d3a] dark:bg-[#14161c]">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="settings-power-countdown-input"
                  className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100"
                >
                  <Timer className="h-3.5 w-3.5 text-[#5865F2]" />
                  {t.settingsPowerCountdownLabel}
                </label>
                <button
                  type="button"
                  data-testid="settings-reset-power-countdown"
                  title={t.settingsPowerCountdownResetTitle}
                  onClick={onResetPowerCountdownSeconds}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 transition hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300 dark:hover:text-indigo-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  {t.settingsPowerCountdownResetButton}
                </button>
              </div>
              <NumericInput
                data-testid="settings-power-countdown-input"
                aria-label={t.settingsPowerCountdownLabel}
                min={10}
                max={600}
                step={5}
                fallbackValue={60}
                value={powerCountdownSeconds}
                onChange={onPowerCountdownSecondsChange}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 outline-none focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
              />
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t.settingsPowerCountdownDesc}
              </p>
            </div>
          </section>

          {/* 3. Discord Bot Token Section */}
          <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#5865F2]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white">
                {t.settingsSectionTokenTitle}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tokenSource === "saved"
                ? t.botTokenStatusSaved
                : t.botTokenStatusNone}
            </p>
            <button
              type="button"
              data-testid="settings-open-token-button"
              disabled={isJobActive}
              onClick={() => {
                onClose();
                onOpenTokenModal();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2] hover:text-[#5865F2] disabled:opacity-50 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {t.settingsManageTokenButton}
            </button>
          </section>

          {/* 3. Appearance & Language Section */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-[#5865F2]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white">
                {t.settingsSectionAppearanceTitle}
              </h3>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                {t.settingsLanguageLabel}
              </span>
              <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-[#2e3240] dark:bg-[#111216]">
                {(["vi", "en"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    data-testid={`settings-lang-${lang}`}
                    onClick={() => onSelectLocale(lang)}
                    className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
                      locale === lang
                        ? "bg-[#5865F2] text-white"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    {lang === "vi" ? "Tiếng Việt" : "English"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                {t.settingsThemeLabel}
              </span>
              <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-[#2e3240] dark:bg-[#111216]">
                <button
                  type="button"
                  data-testid="settings-theme-dark"
                  onClick={() => onSelectTheme("dark")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold transition ${
                    theme === "dark"
                      ? "bg-[#5865F2] text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  <Moon className="h-3 w-3" />
                  {t.settingsThemeDark}
                </button>
                <button
                  type="button"
                  data-testid="settings-theme-light"
                  onClick={() => onSelectTheme("light")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold transition ${
                    theme === "light"
                      ? "bg-[#5865F2] text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  <Sun className="h-3 w-3" />
                  {t.settingsThemeLight}
                </button>
              </div>
            </div>
          </section>

          {/* 4. Local Storage (%APPDATA%) Section */}
          <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-[#5865F2]" />
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900 dark:text-white">
                {t.settingsSectionStorageTitle}
              </h3>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t.settingsStorageDesc}
            </p>
            {dataDir && (
              <p
                data-testid="settings-data-dir"
                title={dataDir}
                className="truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-300"
              >
                {dataDir}
              </p>
            )}
            {canOpenDataDir && (
              <button
                type="button"
                data-testid="settings-open-storage-button"
                onClick={onOpenDataDir}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {t.settingsOpenStorageButton}
              </button>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
