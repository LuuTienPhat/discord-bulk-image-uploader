"use client";

import {
  CheckCircle2,
  ChevronDown,
  FolderOpen,
  FolderTree,
  Hash,
  Loader2,
  Pause,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  DiscordCategory,
  DiscordChannel,
  DiscordGuild,
  FolderScanSummary,
  PostUploadAction,
  UploadJobSnapshot,
} from "@/lib/types";
import { formatBytes, formatNumber } from "@/lib/client/format";
import { Locale, MESSAGES } from "@/lib/client/i18n";
import { NumericInput } from "@/components/NumericInput";

export type ChannelSelectionMode = "picker" | "manual";

export const CATEGORY_ALL = "__all__";
export const CATEGORY_UNCATEGORIZED = "__uncategorized__";

interface ConfigSidebarProps {
  locale: Locale;
  folderPath: string;
  onFolderPathChange: (value: string) => void;
  recentFolders: string[];
  onRemoveRecentFolder: (folderPath: string) => void;
  onClearRecentFolders: () => void;
  scanSummary: FolderScanSummary | null;
  scanning: boolean;
  scanError: string | null;
  onScanFolder: (overridePath?: string) => void;
  onOpenBrowser: () => void;

  // Strictly isolated channel mode & state
  channelMode: ChannelSelectionMode;
  onChannelModeChange: (mode: ChannelSelectionMode) => void;

  // 3-Level Dropdown tab state (Server -> Category -> Channel/Thread)
  guilds: DiscordGuild[];
  categories: DiscordCategory[];
  channels: DiscordChannel[];
  loadingGuilds: boolean;
  loadingChannels: boolean;
  refreshingChannels: boolean;
  dropdownGuildId: string;
  dropdownCategoryId: string;
  dropdownChannelId: string;
  dropdownError: string | null;
  onSelectDropdownGuild: (guildId: string) => void;
  onSelectDropdownCategory: (categoryId: string) => void;
  onSelectDropdownChannel: (channelId: string, channelName: string) => void;
  onRefreshChannels: () => void;

  // Manual Channel ID tab state
  manualChannelId: string;
  manualVerifiedChannel: DiscordChannel | null;
  manualError: string | null;
  verifyingChannel: boolean;
  onManualChannelIdChange: (value: string) => void;
  onVerifyManualChannel: (channelId: string) => Promise<void>;

  batchSize: number;
  uploadDelayMs: number;
  retryDelayMs: number;
  maxRetries: number;
  maxFileSizeMb: number;
  maxBatchPayloadMb: number;
  batchParamsExpanded: boolean;
  onToggleBatchParamsExpanded: () => void;
  onResetBatchParams: () => void;
  moveToUploaded: boolean;
  postUploadAction: PostUploadAction;
  powerCountdownSeconds: number;
  onPostUploadActionChange: (action: PostUploadAction) => void;
  dryRun: boolean;
  onUpdateConfigField: <
    K extends
      | "batchSize"
      | "uploadDelayMs"
      | "retryDelayMs"
      | "maxRetries"
      | "maxFileSizeMb"
      | "maxBatchPayloadMb"
      | "moveToUploaded",
  >(
    key: K,
    value: K extends "moveToUploaded" ? boolean : number,
  ) => void;

  snapshot: UploadJobSnapshot;
  submittingAction: boolean;
  onStartUpload: () => void;
  onPauseUpload: () => void;
  onResumeUpload: () => void;
  onStopUpload: () => void;
  onRetryFailed: () => void;
}

const NUMERIC_INPUT_CLASS =
  "h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 font-mono text-xs text-slate-900 outline-none focus:border-[#5865F2] disabled:opacity-60 dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100";

export function ConfigSidebar({
  locale,
  folderPath,
  onFolderPathChange,
  recentFolders,
  onRemoveRecentFolder,
  onClearRecentFolders,
  scanSummary,
  scanning,
  scanError,
  onScanFolder,
  onOpenBrowser,
  channelMode,
  onChannelModeChange,
  guilds,
  categories,
  channels,
  loadingGuilds,
  loadingChannels,
  refreshingChannels,
  dropdownGuildId,
  dropdownCategoryId,
  dropdownChannelId,
  dropdownError,
  onSelectDropdownGuild,
  onSelectDropdownCategory,
  onSelectDropdownChannel,
  onRefreshChannels,
  manualChannelId,
  manualVerifiedChannel,
  manualError,
  verifyingChannel,
  onManualChannelIdChange,
  onVerifyManualChannel,
  batchSize,
  uploadDelayMs,
  retryDelayMs,
  maxRetries,
  maxFileSizeMb,
  maxBatchPayloadMb,
  batchParamsExpanded,
  onToggleBatchParamsExpanded,
  onResetBatchParams,
  moveToUploaded,
  postUploadAction,
  powerCountdownSeconds,
  onPostUploadActionChange,
  dryRun,
  onUpdateConfigField,
  snapshot,
  submittingAction,
  onStartUpload,
  onPauseUpload,
  onResumeUpload,
  onStopUpload,
  onRetryFailed,
}: ConfigSidebarProps) {
  const t = MESSAGES[locale];

  const isRunning = snapshot.status === "running";
  const isPaused = snapshot.status === "paused";
  const isStopping = snapshot.status === "stopping";
  const isLocked = isRunning || isPaused || isStopping;

  const activeChannelId =
    channelMode === "picker" ? dropdownChannelId : manualChannelId.trim();

  const canStart =
    !isLocked &&
    !submittingAction &&
    folderPath.trim().length > 0 &&
    activeChannelId.length > 0;

  // Filter channels by selected Category (3-level hierarchy)
  const hasUncategorized = channels.some((ch) => !ch.parentId);
  const filteredChannels = channels.filter((ch) => {
    if (dropdownCategoryId === CATEGORY_ALL) return true;
    if (dropdownCategoryId === CATEGORY_UNCATEGORIZED) return !ch.parentId;
    return ch.parentId === dropdownCategoryId;
  });

  const countForCategory = (catId: string): number =>
    channels.filter((ch) => ch.parentId === catId).length;

  return (
    <aside className="flex flex-col gap-4">
      {/* 1. Folder Selector */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-[#5865F2]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.sectionFolderTitle}
            </h2>
          </div>
          <button
            type="button"
            data-testid="browse-folder-button"
            disabled={isLocked}
            onClick={onOpenBrowser}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2] hover:text-[#5865F2] disabled:opacity-50 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
          >
            {t.browseMachine}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onScanFolder();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            data-testid="folder-path-input"
            disabled={isLocked}
            value={folderPath}
            onChange={(e) => onFolderPathChange(e.target.value)}
            placeholder={t.folderPlaceholder}
            title={folderPath.trim() ? folderPath : t.folderPlaceholder}
            className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 font-mono text-xs text-slate-900 outline-none focus:border-[#5865F2] disabled:opacity-60 dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
          />
          <button
            type="submit"
            data-testid="scan-folder-button"
            disabled={scanning || isLocked || !folderPath.trim()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#5865F2] px-3 text-xs font-semibold text-white transition hover:bg-[#4752c4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {scanning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            {t.scanButton}
          </button>
        </form>

        {scanError && (
          <p className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-300">
            {scanError}
          </p>
        )}

        {scanSummary && (
          <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 p-2.5 text-xs dark:border-[#2a2d3a] dark:bg-[#14161c]">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>{t.pendingValidLabel}</span>
              <strong className="text-slate-900 dark:text-white">
                {formatNumber(scanSummary.pendingCount, locale)} {t.imagesUnit} (
                {formatBytes(scanSummary.totalPendingBytes)})
              </strong>
            </div>
            <div className="mt-1 flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>{t.uploadedSubfolderLabel}</span>
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatNumber(scanSummary.uploadedFolderCount, locale)}{" "}
                {t.imagesUnit}
              </strong>
            </div>
            {scanSummary.oversizedCount > 0 && (
              <div className="mt-1 flex items-center justify-between text-amber-600 dark:text-amber-400">
                <span>
                  {t.oversizedExceedLabel} {maxFileSizeMb} MB:
                </span>
                <strong>
                  {formatNumber(scanSummary.oversizedCount, locale)}{" "}
                  {t.imagesUnit}
                </strong>
              </div>
            )}
          </div>
        )}

        {recentFolders.length > 0 && (
          <div className="mt-3" data-testid="recent-folders-section">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {t.recentFoldersHeading}
              </p>
              <button
                type="button"
                data-testid="clear-recent-folders-button"
                disabled={isLocked}
                onClick={onClearRecentFolders}
                title={t.clearAllRecentFoldersTitle}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-500/10 disabled:opacity-50 dark:text-rose-400"
              >
                <Trash2 className="h-3 w-3" />
                {t.clearAllRecentFolders}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recentFolders.map((recent) => (
                <div
                  key={recent}
                  data-testid="recent-folder-item"
                  className="group inline-flex max-w-full items-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 text-[11px] text-slate-600 transition hover:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300"
                >
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      onFolderPathChange(recent);
                      onScanFolder(recent);
                    }}
                    title={recent}
                    className="max-w-[180px] truncate px-2 py-1 font-mono transition hover:text-[#5865F2] disabled:opacity-50 dark:hover:text-indigo-300"
                  >
                    {recent.split(/[\\/]/).filter(Boolean).pop() || recent}
                  </button>
                  <button
                    type="button"
                    data-testid="remove-recent-folder-button"
                    disabled={isLocked}
                    aria-label={t.removeRecentFolderAria}
                    title={t.removeRecentFolderAria}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveRecentFolder(recent);
                    }}
                    className="flex h-full items-center border-l border-slate-200/80 px-1.5 py-1 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-600 disabled:opacity-40 dark:border-[#2e3240] dark:hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Discord Channel Selector (Strictly Isolated 3-Level Dropdown vs Manual ID Tabs) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Hash className="h-4 w-4 shrink-0 text-[#5865F2]" />
            <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {t.sectionChannelTitle}
            </h2>
          </div>

          <div className="flex shrink-0 rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold dark:border-[#2e3240] dark:bg-[#111216]">
            <button
              type="button"
              data-testid="dropdown-channel-tab"
              disabled={isLocked}
              onClick={() => onChannelModeChange("picker")}
              className={`whitespace-nowrap rounded-md px-2 py-0.5 transition disabled:opacity-60 ${
                channelMode === "picker"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#232630] dark:text-white"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {t.channelModeDropdown}
            </button>
            <button
              type="button"
              data-testid="manual-channel-tab"
              disabled={isLocked}
              onClick={() => onChannelModeChange("manual")}
              className={`whitespace-nowrap rounded-md px-2 py-0.5 transition disabled:opacity-60 ${
                channelMode === "manual"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#232630] dark:text-white"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {t.channelModeManual}
            </button>
          </div>
        </div>

        {channelMode === "picker" ? (
          <div className="space-y-2.5">
            {/* Level 1: Server (Guild) + Refresh Button */}
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <Server className="h-3.5 w-3.5" />
                  {t.guildLabel}
                </label>
                <button
                  type="button"
                  data-testid="refresh-channels-button"
                  disabled={isLocked || refreshingChannels || loadingGuilds || loadingChannels}
                  onClick={onRefreshChannels}
                  title={t.refreshChannelsTitle}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 transition hover:border-[#5865F2] hover:text-[#5865F2] disabled:opacity-50 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${refreshingChannels || loadingChannels ? "animate-spin" : ""}`}
                  />
                  {t.refreshChannelsButton}
                </button>
              </div>
              <select
                data-testid="guild-select"
                disabled={isLocked || loadingGuilds || guilds.length === 0}
                value={dropdownGuildId}
                onChange={(e) => onSelectDropdownGuild(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none focus:border-[#5865F2] disabled:opacity-60 dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
              >
                {guilds.length === 0 ? (
                  <option value="">
                    {loadingGuilds ? t.loadingGuilds : t.noGuildsPlaceholder}
                  </option>
                ) : (
                  <>
                    <option value="">{t.selectServerPlaceholder}</option>
                    {guilds.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            {/* Level 2: Category Dropdown */}
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <FolderTree className="h-3.5 w-3.5" />
                {t.categoryLabel}
              </label>
              <select
                data-testid="category-select"
                disabled={isLocked || loadingChannels || !dropdownGuildId}
                value={dropdownCategoryId}
                onChange={(e) => onSelectDropdownCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none focus:border-[#5865F2] disabled:opacity-60 dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
              >
                {!dropdownGuildId ? (
                  <option value={CATEGORY_ALL}>{t.selectGuildFirst}</option>
                ) : loadingChannels ? (
                  <option value={CATEGORY_ALL}>{t.loadingChannels}</option>
                ) : (
                  <>
                    <option value={CATEGORY_ALL}>
                      {t.allCategoriesOption} ({channels.length})
                    </option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name} ({countForCategory(cat.id)})
                      </option>
                    ))}
                    {hasUncategorized && (
                      <option value={CATEGORY_UNCATEGORIZED}>
                        {t.uncategorizedOption} (
                        {channels.filter((ch) => !ch.parentId).length})
                      </option>
                    )}
                  </>
                )}
              </select>
            </div>

            {/* Level 3: Channel / Active Thread Dropdown */}
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Hash className="h-3.5 w-3.5" />
                {t.textChannelLabel}
              </label>
              <select
                data-testid="channel-select"
                disabled={
                  isLocked ||
                  loadingChannels ||
                  !dropdownGuildId ||
                  filteredChannels.length === 0
                }
                value={dropdownChannelId}
                onChange={(e) => {
                  const id = e.target.value;
                  const ch = filteredChannels.find((c) => c.id === id);
                  onSelectDropdownChannel(id, ch?.name ?? "");
                }}
                className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none focus:border-[#5865F2] disabled:opacity-60 dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
              >
                {!dropdownGuildId ? (
                  <option value="">{t.selectGuildFirst}</option>
                ) : loadingChannels ? (
                  <option value="">{t.loadingChannels}</option>
                ) : filteredChannels.length === 0 ? (
                  <option value="">{t.selectChannelPlaceholder}</option>
                ) : (
                  <>
                    <option value="">{t.selectChannelPlaceholder}</option>
                    {filteredChannels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.isThread
                          ? `↳ #${ch.name} [${t.threadSuffix}${ch.parentChannelName ? ` · #${ch.parentChannelName}` : ""}]`
                          : `#${ch.name}`}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            {dropdownError && (
              <p
                data-testid="dropdown-channel-error"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-300"
              >
                {dropdownError}
              </p>
            )}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onVerifyManualChannel(manualChannelId);
            }}
            className="space-y-2"
          >
            <div className="flex gap-2">
              <input
                type="text"
                data-testid="manual-channel-input"
                disabled={isLocked}
                value={manualChannelId}
                onChange={(e) => onManualChannelIdChange(e.target.value)}
                placeholder={t.manualChannelPlaceholder}
                className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 font-mono text-xs text-slate-900 outline-none focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
              />
              <button
                type="submit"
                data-testid="verify-channel-button"
                disabled={
                  isLocked || verifyingChannel || !manualChannelId.trim()
                }
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-slate-200 px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-300 disabled:opacity-50 dark:bg-[#2a2e3d] dark:text-slate-100"
              >
                {verifyingChannel ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                {t.verifyChannelButton}
              </button>
            </div>

            {manualVerifiedChannel && (
              <p
                data-testid="manual-channel-verified"
                className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t.selectedChannelPrefix}{" "}
                  <strong>#{manualVerifiedChannel.name}</strong> (
                  <span className="font-mono">{manualVerifiedChannel.id}</span>)
                </span>
              </p>
            )}

            {manualError && (
              <p
                data-testid="manual-channel-error"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-300"
              >
                {manualError}
              </p>
            )}

            {!manualVerifiedChannel && !manualError && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.channelUnverifiedHint}
              </p>
            )}
          </form>
        )}
      </section>

      {/* 3. Upload Parameters & Post-Upload Power Action */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
        <div className="mb-3 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#5865F2]" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.sectionParamsTitle}
          </h2>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-[#2a2d3a] dark:bg-[#14161c]">
          <button
            type="button"
            data-testid="batch-params-toggle"
            aria-expanded={batchParamsExpanded}
            onClick={onToggleBatchParamsExpanded}
            className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-100/80 dark:hover:bg-white/[0.03]"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {t.batchParamsToggleLabel}
              </p>
              <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                {batchSize} {t.imagesUnit} · {uploadDelayMs}ms · {maxFileSizeMb}/
                {maxBatchPayloadMb}MB
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                batchParamsExpanded ? "rotate-180 text-[#5865F2]" : ""
              }`}
            />
          </button>

          {batchParamsExpanded && (
            <div
              data-testid="batch-params-content"
              className="space-y-3 border-t border-slate-200/80 p-3 dark:border-[#2a2d3a]"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {t.batchSizeLabel}
                  </span>
                  <NumericInput
                    data-testid="batch-size-input"
                    aria-label={t.batchSizeLabel}
                    min={1}
                    max={10}
                    fallbackValue={1}
                    disabled={isLocked}
                    value={batchSize}
                    onChange={(next) => onUpdateConfigField("batchSize", next)}
                    className={NUMERIC_INPUT_CLASS}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {t.uploadDelayLabel}
                  </span>
                  <NumericInput
                    data-testid="upload-delay-input"
                    aria-label={t.uploadDelayLabel}
                    min={0}
                    max={600000}
                    step={250}
                    fallbackValue={0}
                    disabled={isLocked}
                    value={uploadDelayMs}
                    onChange={(next) =>
                      onUpdateConfigField("uploadDelayMs", next)
                    }
                    className={NUMERIC_INPUT_CLASS}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {t.retryDelayLabel}
                  </span>
                  <NumericInput
                    data-testid="retry-delay-input"
                    aria-label={t.retryDelayLabel}
                    min={0}
                    max={600000}
                    step={500}
                    fallbackValue={0}
                    disabled={isLocked}
                    value={retryDelayMs}
                    onChange={(next) =>
                      onUpdateConfigField("retryDelayMs", next)
                    }
                    className={NUMERIC_INPUT_CLASS}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {t.maxRetriesLabel}
                  </span>
                  <NumericInput
                    data-testid="max-retries-input"
                    aria-label={t.maxRetriesLabel}
                    min={1}
                    max={10}
                    fallbackValue={3}
                    disabled={isLocked}
                    value={maxRetries}
                    onChange={(next) => onUpdateConfigField("maxRetries", next)}
                    className={NUMERIC_INPUT_CLASS}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {t.maxFileSizeLabel}
                  </span>
                  <NumericInput
                    data-testid="max-file-size-input"
                    aria-label={t.maxFileSizeLabel}
                    min={1}
                    max={100}
                    fallbackValue={10}
                    disabled={isLocked}
                    value={maxFileSizeMb}
                    onChange={(next) =>
                      onUpdateConfigField("maxFileSizeMb", next)
                    }
                    className={NUMERIC_INPUT_CLASS}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {t.maxBatchPayloadLabel}
                  </span>
                  <NumericInput
                    data-testid="max-batch-payload-input"
                    aria-label={t.maxBatchPayloadLabel}
                    min={1}
                    max={200}
                    fallbackValue={100}
                    disabled={isLocked}
                    value={maxBatchPayloadMb}
                    onChange={(next) =>
                      onUpdateConfigField("maxBatchPayloadMb", next)
                    }
                    className={NUMERIC_INPUT_CLASS}
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="reset-batch-params-button"
                  disabled={isLocked}
                  title={t.batchParamsResetTitle}
                  onClick={onResetBatchParams}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-[#5865F2] hover:text-[#5865F2] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300 dark:hover:text-indigo-300"
                >
                  <RotateCcw className="h-3 w-3" />
                  {t.batchParamsResetButton}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Post-Upload Power Action Selector (Remains editable even while uploading!) */}
        <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 p-2.5 text-xs dark:border-[#2a2d3a] dark:bg-[#14161c]">
          <label className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
            <Power className="h-3.5 w-3.5 text-[#5865F2]" />
            {t.postUploadActionLabel}
          </label>
          <select
            data-testid="post-upload-action-select"
            disabled={
              isStopping ||
              snapshot.powerActionState.status === "countdown" ||
              snapshot.powerActionState.status === "executing"
            }
            value={postUploadAction}
            onChange={(e) =>
              onPostUploadActionChange(e.target.value as PostUploadAction)
            }
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 outline-none focus:border-[#5865F2] disabled:opacity-60 dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
          >
            <option value="none">{t.powerActionNone}</option>
            <option value="sleep">{t.powerActionSleep}</option>
            <option value="hibernate">{t.powerActionHibernate}</option>
            <option value="shutdown">{t.powerActionShutdown}</option>
          </select>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {t.powerActionHint.replace(
              "{seconds}",
              String(powerCountdownSeconds),
            )}
          </p>
        </div>

        <label className="mt-2.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 p-2.5 text-xs dark:border-[#2a2d3a] dark:bg-[#14161c]">
          <input
            type="checkbox"
            data-testid="move-to-uploaded-checkbox"
            disabled={isLocked}
            checked={moveToUploaded}
            onChange={(e) =>
              onUpdateConfigField("moveToUploaded", e.target.checked)
            }
            className="mt-0.5 h-4 w-4 rounded accent-[#5865F2]"
          />
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {t.moveToUploadedTitle}{" "}
              <code className="font-mono">uploaded/</code>
            </span>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {dryRun ? t.moveToUploadedDryRunNote : t.moveToUploadedRealNote}
            </p>
          </div>
        </label>

        {/* Action Buttons */}
        <div className="mt-4 space-y-2">
          {!isLocked ? (
            <button
              type="button"
              data-testid="start-upload-button"
              disabled={!canStart}
              onClick={onStartUpload}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-4 text-sm font-bold text-white shadow-md shadow-[#5865F2]/25 transition hover:bg-[#4752c4] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submittingAction ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
              {dryRun ? t.startDryRunButton : t.startUploadButton}
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {isRunning ? (
                <button
                  type="button"
                  data-testid="pause-upload-button"
                  disabled={submittingAction}
                  onClick={onPauseUpload}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
                >
                  <Pause className="h-4 w-4 fill-current" />
                  {t.pauseButton}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="resume-upload-button"
                  disabled={submittingAction || isStopping}
                  onClick={onResumeUpload}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {t.resumeButton}
                </button>
              )}

              <button
                type="button"
                data-testid="stop-upload-button"
                disabled={submittingAction || isStopping}
                onClick={onStopUpload}
                className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                {isStopping ? t.stoppingButton : t.stopButton}
              </button>
            </div>
          )}

          {!isLocked && snapshot.failedBatches.length > 0 && (
            <button
              type="button"
              onClick={onRetryFailed}
              disabled={submittingAction}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs font-bold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.retryFailedPrefix} {snapshot.failedBatches.length}{" "}
              {t.retryFailedSuffix}
            </button>
          )}
        </div>
      </section>
    </aside>
  );
}
