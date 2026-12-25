"use client";

import {
  BookOpen,
  Bot,
  FlaskConical,
  ImageUp,
  KeyRound,
  Languages,
  Moon,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sun,
  Wifi,
  WifiOff,
} from "lucide-react";
import { DiscordBotInfo } from "@/lib/types";
import { Locale, MESSAGES } from "@/lib/client/i18n";

interface HeaderBarProps {
  locale: Locale;
  theme: "dark" | "light";
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  botInfo: DiscordBotInfo | null;
  checkingBot: boolean;
  dryRun: boolean;
  globalMockMode: boolean;
  isJobActive: boolean;
  sseConnected: boolean;
  hasUpdateNotification: boolean;
  onToggleDryRun: (next: boolean) => void;
  onRefreshBot: () => void;
  onOpenTokenModal: () => void;
  onOpenDocs: () => void;
  onOpenSettings: () => void;
}

export function HeaderBar({
  locale,
  theme,
  onToggleLocale,
  onToggleTheme,
  botInfo,
  checkingBot,
  dryRun,
  globalMockMode,
  isJobActive,
  sseConnected,
  hasUpdateNotification,
  onToggleDryRun,
  onRefreshBot,
  onOpenTokenModal,
  onOpenDocs,
  onOpenSettings,
}: HeaderBarProps) {
  const t = MESSAGES[locale];

  return (
    <header
      tabIndex={-1}
      className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 outline-none backdrop-blur-md dark:border-[#2a2d3a] dark:bg-[#16181f]/90"
    >
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5865F2] text-white shadow-md shadow-[#5865F2]/25">
            <ImageUp className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                Discord Bulk Image Uploader
              </h1>
              <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-[#232630] dark:text-slate-300 sm:inline-block">
                {t.localhostBadge}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.appSubtitle}
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* SSE indicator */}
          <div
            title={sseConnected ? t.sseConnectedTitle : t.sseReconnectingTitle}
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium md:flex ${
              sseConnected
                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
            }`}
          >
            {sseConnected ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 animate-pulse" />
            )}
            <span>{sseConnected ? t.sseConnected : t.sseReconnecting}</span>
          </div>

          {/* Bot Status Pill */}
          <div
            data-testid="bot-status-pill"
            className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
              botInfo?.connected
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            }`}
          >
            {botInfo?.avatarUrl ? (
              <img
                src={botInfo.avatarUrl}
                alt="Bot Avatar"
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <Bot className="h-4 w-4 shrink-0" />
            )}
            <span className="max-w-[180px] truncate">
              {checkingBot
                ? t.botChecking
                : botInfo?.connected
                  ? botInfo.globalName || botInfo.username
                  : botInfo?.hasToken
                    ? t.botError
                    : t.botNoToken}
            </span>
            <button
              type="button"
              data-testid="bot-token-settings-button"
              onClick={onOpenTokenModal}
              disabled={isJobActive}
              title={t.botTokenButtonTitle}
              aria-label={t.botTokenButtonTitle}
              className="rounded-full p-0.5 transition hover:bg-black/10 disabled:opacity-50 dark:hover:bg-white/10"
            >
              <KeyRound className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRefreshBot}
              disabled={checkingBot}
              title={t.botRefreshTitle}
              className="rounded-full p-0.5 transition hover:bg-black/10 disabled:opacity-50 dark:hover:bg-white/10"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${checkingBot ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          {/* Dry-Run Toggle */}
          <button
            type="button"
            data-testid="dry-run-toggle"
            disabled={isJobActive || globalMockMode}
            onClick={() => onToggleDryRun(!dryRun)}
            title={globalMockMode ? t.dryRunGlobalTitle : t.dryRunToggleTitle}
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 ${
              dryRun || globalMockMode
                ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300 dark:hover:bg-[#2b2f3d]"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>
              {dryRun || globalMockMode ? t.dryRunLabelOn : t.dryRunLabelOff}
            </span>
          </button>

          {/* Documentation Side Panel Trigger */}
          <button
            type="button"
            data-testid="docs-button"
            onClick={onOpenDocs}
            title={t.docsNavLinkTitle}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2]/50 hover:bg-[#5865F2]/10 hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:border-[#5865F2]/60 dark:hover:text-indigo-300"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#5865F2]" />
            <span>{t.docsNavLink}</span>
          </button>

          {/* Language Switcher (VI / EN) */}
          <button
            type="button"
            data-testid="language-toggle"
            onClick={onToggleLocale}
            aria-label={t.languageToggleAria}
            title={t.languageToggleTitle}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:bg-[#2e3240]"
          >
            <Languages className="h-3.5 w-3.5 text-[#5865F2]" />
            <span className={locale === "vi" ? "text-[#5865F2] dark:text-indigo-300" : "opacity-55"}>
              VI
            </span>
            <span className="opacity-35">/</span>
            <span className={locale === "en" ? "text-[#5865F2] dark:text-indigo-300" : "opacity-55"}>
              EN
            </span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            data-testid="theme-toggle"
            onClick={onToggleTheme}
            aria-label={t.themeToggleAria}
            title={theme === "dark" ? t.themeToLight : t.themeToDark}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 transition hover:bg-slate-200 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:bg-[#2e3240]"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>

          {/* Settings Side Panel Trigger */}
          <button
            type="button"
            data-testid="settings-button"
            onClick={onOpenSettings}
            aria-label={t.settingsButtonAria}
            title={t.settingsButtonTitle}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 transition hover:border-[#5865F2]/50 hover:bg-[#5865F2]/10 hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:border-[#5865F2]/60 dark:hover:text-indigo-300"
          >
            <Settings className="h-4 w-4" />
            {hasUpdateNotification && (
              <span
                data-testid="settings-update-dot"
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#232630]"
              />
            )}
          </button>
        </div>
      </div>

      {/* Amber Dry-Run Warning Banner */}
      {(dryRun || globalMockMode) && (
        <div
          data-testid="dry-run-banner"
          className="border-t border-amber-500/25 bg-amber-500/10 px-4 py-1.5 text-center text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            {t.dryRunBannerPrefix} <strong>{t.dryRunBannerStrong}</strong>{" "}
            {t.dryRunBannerSuffix}
          </span>
        </div>
      )}
    </header>
  );
}
