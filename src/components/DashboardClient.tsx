"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { History, Images, Terminal } from "lucide-react";
import {
  AppSettings,
  AppUpdateState,
  DEFAULT_APP_SETTINGS,
  DesktopAppBridge,
  DiscordBotInfo,
  DiscordCategory,
  DiscordChannel,
  DiscordGuild,
  FolderScanPage,
  ImageFileStatus,
  LogEntry,
  PostUploadAction,
  RunHistoryRecord,
  UpdateMode,
  UploadJobSnapshot,
} from "@/lib/types";
import {
  LANGUAGE_STORAGE_KEY,
  Locale,
  MESSAGES,
  normalizeLocale,
} from "@/lib/client/i18n";
import {
  DEFAULT_GALLERY_DENSITY,
  DEFAULT_GALLERY_PAGE_SIZE,
  GALLERY_DENSITY_STORAGE_KEY,
  GALLERY_PAGE_SIZE_STORAGE_KEY,
  GalleryDensity,
  GalleryPageSize,
  normalizeGalleryDensity,
  normalizeGalleryPageSize,
} from "@/lib/client/gallery-prefs";
import { formatNumber } from "@/lib/client/format";
import { HeaderBar } from "@/components/HeaderBar";
import { AppFooter } from "@/components/AppFooter";
import { BackToTopButton } from "@/components/BackToTopButton";
import {
  CATEGORY_ALL,
  CATEGORY_UNCATEGORIZED,
  ChannelSelectionMode,
  ConfigSidebar,
} from "@/components/ConfigSidebar";
import { ProgressOverview } from "@/components/ProgressOverview";
import { ActiveBatchPreview } from "@/components/ActiveBatchPreview";
import { ImageGalleryTab } from "@/components/ImageGalleryTab";
import { LiveLogTab } from "@/components/LiveLogTab";
import { HistoryTab } from "@/components/HistoryTab";
import { FolderBrowserModal } from "@/components/FolderBrowserModal";
import { BotTokenModal } from "@/components/BotTokenModal";
import { DocsDrawer } from "@/components/DocsDrawer";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { UpdateBanner } from "@/components/UpdateBanner";

declare global {
  interface Window {
    desktopApp?: DesktopAppBridge;
  }
}

const PREVIEW_COLLAPSED_STORAGE_KEY = "discord-uploader-preview-collapsed";

const INITIAL_UPDATE_STATE: AppUpdateState = {
  status: "idle",
  currentVersion: "1.2.0",
  latestVersion: null,
  releaseUrl: null,
  percent: 0,
  bytesPerSecond: 0,
  transferred: 0,
  total: 0,
  canAutoInstall: false,
  checkedAt: null,
};

const INITIAL_SNAPSHOT: UploadJobSnapshot = {
  seq: 0,
  jobId: null,
  status: "idle",
  config: null,
  startedAt: null,
  finishedAt: null,
  logFileName: null,
  totalImages: 0,
  uploadedImages: 0,
  failedImages: 0,
  oversizedImages: 0,
  remainingImages: 0,
  totalBatches: 0,
  completedBatches: 0,
  failedBatches: [],
  currentBatch: null,
  waitState: { kind: "none", untilMs: 0, durationMs: 0, reason: "" },
  powerActionState: {
    action: "none",
    status: "idle",
    untilMs: 0,
    durationMs: 0,
    dryRun: false,
  },
  imagesPerMinute: 0,
  etaSeconds: null,
  fileStatuses: {},
  recentLogs: [],
};

export function DashboardClient() {
  // Language & Theme state (synchronized across HeaderBar, SettingsDrawer & settings.json)
  const [locale, setLocale] = useState<Locale>("vi");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const t = MESSAGES[locale];

  // Track preference keys already changed by the user in this session so slow initial GET /api/settings never clobbers them
  const userTouchedPrefsRef = useRef<Set<string>>(new Set());
  // Serialized PUT /api/settings queue so rapid changes never race
  const settingsSaveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const persistSettings = useCallback((partial: Partial<AppSettings>) => {
    settingsSaveQueueRef.current = settingsSaveQueueRef.current
      .then(async () => {
        await fetch("/api/settings", {
          method: "PUT",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(partial),
        });
      })
      .catch(() => undefined);
  }, []);

  // Sync browser tab & Electron native window title dynamically when language changes
  useEffect(() => {
    const syncTitle = () => {
      document.title = t.appPageTitle;
      window.desktopApp?.setTitle?.(t.appPageTitle);
    };
    syncTitle();
    const rafId = window.requestAnimationFrame(syncTitle);
    return () => window.cancelAnimationFrame(rafId);
  }, [t.appPageTitle]);

  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    try {
      const saved = normalizeLocale(localStorage.getItem(LANGUAGE_STORAGE_KEY));
      setLocale(saved);
      document.documentElement.lang = saved;
    } catch {
      // ignore storage errors
    }
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");
  }, []);

  const handleSelectLocale = (next: Locale) => {
    userTouchedPrefsRef.current.add("locale");
    setLocale(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    persistSettings({ locale: next });
  };

  const handleToggleLocale = () => {
    handleSelectLocale(locale === "vi" ? "en" : "vi");
  };

  const handleSelectTheme = (next: "dark" | "light") => {
    userTouchedPrefsRef.current.add("theme");
    setTheme(next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    try {
      localStorage.setItem("discord-uploader-theme", next);
    } catch {
      // ignore storage errors
    }
    persistSettings({ theme: next });
  };

  const handleToggleTheme = () => {
    handleSelectTheme(theme === "dark" ? "light" : "dark");
  };

  // Bot & Discord state — strictly isolated between Dropdown and Manual ID tabs
  const [botInfo, setBotInfo] = useState<DiscordBotInfo | null>(null);
  const [checkingBot, setCheckingBot] = useState(true);
  const [globalMockMode, setGlobalMockMode] = useState(false);

  const [channelMode, setChannelMode] = useState<ChannelSelectionMode>("picker");

  // 3-level Dropdown tab state (Server -> Category -> Channel/Thread; never auto-selects channel)
  const [guilds, setGuilds] = useState<DiscordGuild[]>([]);
  const [categories, setCategories] = useState<DiscordCategory[]>([]);
  const [channels, setChannels] = useState<DiscordChannel[]>([]);
  const [loadingGuilds, setLoadingGuilds] = useState(false);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [refreshingChannels, setRefreshingChannels] = useState(false);
  const [dropdownGuildId, setDropdownGuildId] = useState("");
  const [dropdownCategoryId, setDropdownCategoryId] = useState(CATEGORY_ALL);
  const [dropdownChannelId, setDropdownChannelId] = useState("");
  const [dropdownChannelName, setDropdownChannelName] = useState("");
  const [dropdownError, setDropdownError] = useState<string | null>(null);

  // Manual Channel ID tab state (completely separate from Dropdown)
  const [manualChannelId, setManualChannelId] = useState("");
  const [manualVerifiedChannel, setManualVerifiedChannel] =
    useState<DiscordChannel | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);
  const [verifyingChannel, setVerifyingChannel] = useState(false);

  // Folder & Gallery state
  const [folderPath, setFolderPath] = useState("");
  const [recentFolders, setRecentFolders] = useState<string[]>([]);
  const [browserOpen, setBrowserOpen] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [tokenModalOrigin, setTokenModalOrigin] = useState<
    "header" | "settings"
  >("header");
  const [docsDrawerOpen, setDocsDrawerOpen] = useState(false);
  const [docsInitialSection, setDocsInitialSection] = useState<string | null>(
    null,
  );
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);
  const [tokenSource, setTokenSource] = useState<"saved" | "none">("none");
  const [appDataDir, setAppDataDir] = useState("");
  const [canOpenDataDir, setCanOpenDataDir] = useState(false);

  // App Updates state (supports both Electron electron-updater IPC and Web/Portable GitHub Releases API)
  const [updateMode, setUpdateMode] = useState<UpdateMode>(
    DEFAULT_APP_SETTINGS.updateMode,
  );
  const [autoCheckUpdates, setAutoCheckUpdates] = useState<boolean>(
    DEFAULT_APP_SETTINGS.autoCheckUpdates,
  );
  const [updateState, setUpdateState] =
    useState<AppUpdateState>(INITIAL_UPDATE_STATE);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [scanPage, setScanPage] = useState<FolderScanPage | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | ImageFileStatus>(
    "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [galleryPage, setGalleryPage] = useState(1);
  const [galleryPageSize, setGalleryPageSize] = useState<GalleryPageSize>(
    DEFAULT_GALLERY_PAGE_SIZE,
  );
  const [galleryDensity, setGalleryDensity] = useState<GalleryDensity>(
    DEFAULT_GALLERY_DENSITY,
  );
  const galleryPageSizeRef = useRef<GalleryPageSize>(DEFAULT_GALLERY_PAGE_SIZE);
  galleryPageSizeRef.current = galleryPageSize;

  // Config state
  const [batchSize, setBatchSize] = useState(DEFAULT_APP_SETTINGS.batchSize);
  const [uploadDelayMs, setUploadDelayMs] = useState(
    DEFAULT_APP_SETTINGS.uploadDelayMs,
  );
  const [retryDelayMs, setRetryDelayMs] = useState(
    DEFAULT_APP_SETTINGS.retryDelayMs,
  );
  const [maxRetries, setMaxRetries] = useState(DEFAULT_APP_SETTINGS.maxRetries);
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(
    DEFAULT_APP_SETTINGS.maxFileSizeMb,
  );
  const [maxBatchPayloadMb, setMaxBatchPayloadMb] = useState(
    DEFAULT_APP_SETTINGS.maxBatchPayloadMb,
  );
  const [moveToUploaded, setMoveToUploaded] = useState(
    DEFAULT_APP_SETTINGS.moveToUploaded,
  );
  const [previewCollapsed, setPreviewCollapsed] = useState<boolean>(
    DEFAULT_APP_SETTINGS.previewCollapsed,
  );
  const [batchParamsExpanded, setBatchParamsExpanded] = useState<boolean>(
    DEFAULT_APP_SETTINGS.batchParamsExpanded,
  );
  const [historyPageSize, setHistoryPageSize] = useState<5 | 10 | 20>(
    DEFAULT_APP_SETTINGS.historyPageSize,
  );
  const [logAutoScroll, setLogAutoScroll] = useState<boolean>(
    DEFAULT_APP_SETTINGS.logAutoScroll,
  );
  const [powerCountdownSeconds, setPowerCountdownSeconds] = useState<number>(
    DEFAULT_APP_SETTINGS.powerCountdownSeconds,
  );
  // Always defaults to "none" on mount for safety (never accidentally shuts down PC on reload)
  const [postUploadAction, setPostUploadAction] =
    useState<PostUploadAction>("none");
  const [dryRun, setDryRun] = useState(DEFAULT_APP_SETTINGS.dryRun);

  // Live Job, SSE & Tabs state
  const [snapshot, setSnapshot] = useState<UploadJobSnapshot>(INITIAL_SNAPSHOT);
  const [sseReady, setSseReady] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"gallery" | "logs" | "history">(
    "gallery",
  );
  const [history, setHistory] = useState<RunHistoryRecord[]>([]);

  const prevJobStatusRef = useRef<UploadJobSnapshot["status"]>("idle");
  const folderPathRef = useRef(folderPath);
  folderPathRef.current = folderPath;
  const userEditedFolderRef = useRef(false);
  const scanRequestIdRef = useRef(0);
  const channelsRequestIdRef = useRef(0);

  // Monotonic snapshot merge: prevents slower HTTP responses from ever clobbering newer SSE updates
  const applySnapshot = useCallback((next: UploadJobSnapshot) => {
    setSnapshot((prev) => {
      if (
        prev.jobId !== null &&
        next.jobId === prev.jobId &&
        typeof next.seq === "number" &&
        typeof prev.seq === "number" &&
        next.seq < prev.seq
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const isJobActive =
    snapshot.status === "running" ||
    snapshot.status === "paused" ||
    snapshot.status === "stopping";

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/history");
      if (!res.ok) return;
      const json = (await res.json()) as { history: RunHistoryRecord[] };
      setHistory(json.history ?? []);
    } catch {
      // ignore transient errors
    }
  }, []);

  const loadChannels = useCallback(
    async (
      guildId: string,
      useDryRun: boolean,
      preserveCategoryId?: string,
    ) => {
      const requestId = ++channelsRequestIdRef.current;
      // Always clear channel selection so user explicitly chooses the target channel
      setDropdownChannelId("");
      setDropdownChannelName("");
      if (!guildId) {
        setDropdownCategoryId(CATEGORY_ALL);
        setCategories([]);
        setChannels([]);
        return;
      }
      setLoadingChannels(true);
      setDropdownError(null);
      try {
        const res = await fetch(
          `/api/discord/guilds/${encodeURIComponent(guildId)}/channels?dryRun=${useDryRun}`,
          { cache: "no-store" },
        );
        const json = await res.json();
        if (requestId !== channelsRequestIdRef.current) return;
        if (!res.ok) {
          throw new Error(json.error || tRef.current.errLoadChannels);
        }
        const loadedCategories = (json.categories ?? []) as DiscordCategory[];
        const loadedChannels = (json.channels ?? []) as DiscordChannel[];
        setCategories(loadedCategories);
        setChannels(loadedChannels);

        // Restore saved/preserved category if still valid for this server; else fall back to All
        const hasUncat = loadedChannels.some((ch) => !ch.parentId);
        const catValid =
          preserveCategoryId === CATEGORY_ALL ||
          (preserveCategoryId === CATEGORY_UNCATEGORIZED && hasUncat) ||
          (Boolean(preserveCategoryId) &&
            loadedCategories.some((c) => c.id === preserveCategoryId));
        setDropdownCategoryId(
          catValid && preserveCategoryId ? preserveCategoryId : CATEGORY_ALL,
        );
      } catch (err) {
        if (requestId !== channelsRequestIdRef.current) return;
        setCategories([]);
        setChannels([]);
        setDropdownCategoryId(CATEGORY_ALL);
        setDropdownError(
          err instanceof Error ? err.message : tRef.current.errLoadChannels,
        );
      } finally {
        if (requestId === channelsRequestIdRef.current) {
          setLoadingChannels(false);
        }
      }
    },
    [],
  );

  const loadDiscordInfo = useCallback(
    async (
      useDryRun: boolean,
      preserveGuildId?: string,
      preserveCategoryId?: string,
    ) => {
      setCheckingBot(true);
      setDropdownError(null);
      try {
        const res = await fetch(`/api/discord/status?dryRun=${useDryRun}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          bot: DiscordBotInfo;
          globalMockMode: boolean;
        };
        setBotInfo(json.bot);
        setGlobalMockMode(Boolean(json.globalMockMode));
        if (json.globalMockMode) {
          setDryRun(true);
        }

        const effectiveDryRun = useDryRun || Boolean(json.globalMockMode);
        if (json.bot.connected) {
          setLoadingGuilds(true);
          try {
            const gRes = await fetch(
              `/api/discord/guilds?dryRun=${effectiveDryRun}`,
              { cache: "no-store" },
            );
            const gJson = await gRes.json();
            if (gRes.ok && Array.isArray(gJson.guilds)) {
              const guildList = gJson.guilds as DiscordGuild[];
              setGuilds(guildList);
              const keptGuild = preserveGuildId
                ? guildList.find((g) => g.id === preserveGuildId)
                : undefined;
              if (keptGuild) {
                setDropdownGuildId(keptGuild.id);
                await loadChannels(
                  keptGuild.id,
                  effectiveDryRun,
                  preserveCategoryId,
                );
              } else if (guildList.length === 1) {
                setDropdownGuildId(guildList[0].id);
                await loadChannels(
                  guildList[0].id,
                  effectiveDryRun,
                  preserveCategoryId,
                );
              } else {
                setDropdownGuildId("");
                setDropdownCategoryId(CATEGORY_ALL);
                setDropdownChannelId("");
                setDropdownChannelName("");
                setCategories([]);
                setChannels([]);
              }
            }
          } finally {
            setLoadingGuilds(false);
          }
        } else {
          setGuilds([]);
          setCategories([]);
          setChannels([]);
          setDropdownGuildId("");
          setDropdownCategoryId(CATEGORY_ALL);
          setDropdownChannelId("");
          setDropdownChannelName("");
        }
      } catch (err) {
        setBotInfo({
          connected: false,
          mockMode: useDryRun,
          hasToken: false,
          error:
            err instanceof Error ? err.message : tRef.current.errConnectServer,
        });
      } finally {
        setCheckingBot(false);
      }
    },
    [loadChannels],
  );

  const handleRefreshChannels = async () => {
    setRefreshingChannels(true);
    try {
      await loadDiscordInfo(
        dryRun || globalMockMode,
        dropdownGuildId,
        dropdownCategoryId,
      );
    } finally {
      setRefreshingChannels(false);
    }
  };

  const handleRemoveRecentFolder = async (targetPath: string) => {
    try {
      const res = await fetch(
        `/api/settings?recentFolder=${encodeURIComponent(targetPath)}`,
        { method: "DELETE" },
      );
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.settings?.recentFolders)) {
        setRecentFolders(json.settings.recentFolders);
      }
    } catch {
      // ignore transient errors
    }
  };

  const handleClearRecentFolders = async () => {
    try {
      const res = await fetch("/api/settings?allRecent=true", {
        method: "DELETE",
      });
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.settings?.recentFolders)) {
        setRecentFolders(json.settings.recentFolders);
      }
    } catch {
      // ignore transient errors
    }
  };

  const scanFolder = useCallback(
    async (opts?: {
      pathOverride?: string;
      page?: number;
      pageSize?: GalleryPageSize;
      status?: "all" | ImageFileStatus;
      query?: string;
      maxMb?: number;
      recordRecent?: boolean;
    }) => {
      const targetPath = (opts?.pathOverride ?? folderPathRef.current).trim();
      if (!targetPath) return;

      const requestId = ++scanRequestIdRef.current;
      setScanning(true);
      setScanError(null);
      try {
        const effectivePageSize = opts?.pageSize ?? galleryPageSizeRef.current;
        const params = new URLSearchParams({
          path: targetPath,
          page: String(opts?.page ?? galleryPage),
          pageSize: String(effectivePageSize),
          status: opts?.status ?? statusFilter,
          q: opts?.query ?? searchQuery,
          maxFileSizeMb: String(opts?.maxMb ?? maxFileSizeMb),
        });
        if (opts?.recordRecent) {
          params.set("recordRecent", "true");
        }

        const res = await fetch(`/api/folders/scan?${params.toString()}`);
        const json = await res.json();
        if (requestId !== scanRequestIdRef.current) return;
        if (!res.ok) {
          throw new Error(json.error || tRef.current.errScanFolder);
        }
        const pageData = json as FolderScanPage;
        setScanPage(pageData);
        if (pageData.page !== (opts?.page ?? galleryPage)) {
          setGalleryPage(pageData.page);
        }

        if (opts?.recordRecent) {
          const sRes = await fetch("/api/settings");
          if (sRes.ok && requestId === scanRequestIdRef.current) {
            const sJson = await sRes.json();
            if (Array.isArray(sJson.settings?.recentFolders)) {
              setRecentFolders(sJson.settings.recentFolders);
            }
          }
        }
      } catch (err) {
        if (requestId !== scanRequestIdRef.current) return;
        setScanError(
          err instanceof Error ? err.message : tRef.current.errScanFolder,
        );
        setScanPage(null);
      } finally {
        if (requestId === scanRequestIdRef.current) {
          setScanning(false);
        }
      }
    },
    [galleryPage, statusFilter, searchQuery, maxFileSizeMb],
  );

  // Initial load: restore gallery display prefs -> reset finished upload state on reload -> connect SSE -> load settings/discord/history
  useEffect(() => {
    let active = true;

    let initialPageSize: GalleryPageSize = DEFAULT_GALLERY_PAGE_SIZE;
    try {
      initialPageSize = normalizeGalleryPageSize(
        localStorage.getItem(GALLERY_PAGE_SIZE_STORAGE_KEY),
      );
      const savedDensity = normalizeGalleryDensity(
        localStorage.getItem(GALLERY_DENSITY_STORAGE_KEY),
      );
      galleryPageSizeRef.current = initialPageSize;
      setGalleryPageSize(initialPageSize);
      setGalleryDensity(savedDensity);
      if (localStorage.getItem(PREVIEW_COLLAPSED_STORAGE_KEY) === "true") {
        setPreviewCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }

    (async () => {
      try {
        // Reset finished/cancelled/error metrics on fresh page reload (preserves actively running/paused/countdown jobs)
        try {
          const resetRes = await fetch("/api/upload/control", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "reset-idle" }),
          });
          if (resetRes.ok && active) {
            const resetJson = await resetRes.json();
            if (resetJson.snapshot) {
              applySnapshot(resetJson.snapshot as UploadJobSnapshot);
            }
          }
        } catch {
          // ignore transient reset errors
        } finally {
          if (active) setSseReady(true);
        }

        const res = await fetch("/api/settings", { cache: "no-store" });
        const json = res.ok ? await res.json() : null;
        const s = (json?.settings ?? DEFAULT_APP_SETTINGS) as AppSettings;
        if (!active) return;

        const touched = userTouchedPrefsRef.current;

        if (!touched.has("batchSize")) setBatchSize(s.batchSize);
        if (!touched.has("uploadDelayMs")) setUploadDelayMs(s.uploadDelayMs);
        if (!touched.has("retryDelayMs")) setRetryDelayMs(s.retryDelayMs);
        if (!touched.has("maxRetries")) setMaxRetries(s.maxRetries);
        if (!touched.has("maxFileSizeMb")) setMaxFileSizeMb(s.maxFileSizeMb);
        if (!touched.has("maxBatchPayloadMb"))
          setMaxBatchPayloadMb(s.maxBatchPayloadMb);
        if (!touched.has("moveToUploaded")) setMoveToUploaded(s.moveToUploaded);
        if (!touched.has("dryRun")) setDryRun(s.dryRun);
        setRecentFolders(s.recentFolders ?? []);
        if (!touched.has("updateMode"))
          setUpdateMode(s.updateMode === "auto" ? "auto" : "ask");
        if (!touched.has("autoCheckUpdates")) {
          setAutoCheckUpdates(
            typeof s.autoCheckUpdates === "boolean" ? s.autoCheckUpdates : true,
          );
        }

        // Hydrate persisted UI preferences from settings.json (survives Electron restarts & port changes)
        if (!touched.has("locale")) {
          const persistedLocale: Locale = s.locale === "en" ? "en" : "vi";
          setLocale(persistedLocale);
          document.documentElement.lang = persistedLocale;
          try {
            localStorage.setItem(LANGUAGE_STORAGE_KEY, persistedLocale);
          } catch {
            // ignore
          }
        }
        if (!touched.has("theme")) {
          const persistedTheme: "dark" | "light" =
            s.theme === "light" ? "light" : "dark";
          setTheme(persistedTheme);
          if (persistedTheme === "dark") {
            document.documentElement.classList.add("dark");
          } else {
            document.documentElement.classList.remove("dark");
          }
          try {
            localStorage.setItem("discord-uploader-theme", persistedTheme);
          } catch {
            // ignore
          }
        }

        let effectivePageSize: GalleryPageSize = initialPageSize;
        if (!touched.has("galleryPageSize")) {
          effectivePageSize = normalizeGalleryPageSize(s.galleryPageSize);
          galleryPageSizeRef.current = effectivePageSize;
          setGalleryPageSize(effectivePageSize);
          try {
            localStorage.setItem(
              GALLERY_PAGE_SIZE_STORAGE_KEY,
              String(effectivePageSize),
            );
          } catch {
            // ignore
          }
        }
        if (!touched.has("galleryDensity")) {
          const persistedDensity = normalizeGalleryDensity(s.galleryDensity);
          setGalleryDensity(persistedDensity);
          try {
            localStorage.setItem(GALLERY_DENSITY_STORAGE_KEY, persistedDensity);
          } catch {
            // ignore
          }
        }
        if (!touched.has("previewCollapsed")) {
          const collapsedPref = Boolean(s.previewCollapsed);
          setPreviewCollapsed(collapsedPref);
          try {
            localStorage.setItem(
              PREVIEW_COLLAPSED_STORAGE_KEY,
              String(collapsedPref),
            );
          } catch {
            // ignore
          }
        }
        if (!touched.has("batchParamsExpanded")) {
          setBatchParamsExpanded(Boolean(s.batchParamsExpanded));
        }
        if (!touched.has("historyPageSize")) {
          const histSize: 5 | 10 | 20 =
            s.historyPageSize === 10 || s.historyPageSize === 20
              ? s.historyPageSize
              : 5;
          setHistoryPageSize(histSize);
        }
        if (!touched.has("logAutoScroll")) {
          setLogAutoScroll(
            typeof s.logAutoScroll === "boolean" ? s.logAutoScroll : true,
          );
        }
        if (!touched.has("powerCountdownSeconds")) {
          setPowerCountdownSeconds(
            typeof s.powerCountdownSeconds === "number" &&
              s.powerCountdownSeconds >= 10
              ? Math.min(600, Math.round(s.powerCountdownSeconds))
              : DEFAULT_APP_SETTINGS.powerCountdownSeconds,
          );
        }

        const folderInputFocused =
          typeof document !== "undefined" &&
          document.activeElement?.getAttribute("data-testid") ===
            "folder-path-input";
        const shouldRestoreLastFolder =
          Boolean(s.lastFolderPath) &&
          !userEditedFolderRef.current &&
          !folderInputFocused;
        if (shouldRestoreLastFolder) {
          setFolderPath(s.lastFolderPath);
        }

        // Load app info (version & %APPDATA% storage path) and token source
        fetch("/api/app/info", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((info: { version?: string; dataDir?: string } | null) => {
            if (!active || !info) return;
            if (info.dataDir) setAppDataDir(info.dataDir);
            if (info.version) {
              setUpdateState((prev) => ({
                ...prev,
                currentVersion:
                  prev.status === "idle" ? info.version! : prev.currentVersion,
              }));
            }
          })
          .catch(() => undefined);

        fetch("/api/discord/token", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((tok: { source?: string } | null) => {
            if (active && tok) {
              setTokenSource(tok.source === "saved" ? "saved" : "none");
            }
          })
          .catch(() => undefined);

        const bridge = typeof window !== "undefined" ? window.desktopApp : undefined;
        if (bridge?.isElectron) {
          setCanOpenDataDir(typeof bridge.openDataDir === "function");
          if (bridge.updater) {
            void bridge.updater
              .syncPrefs({
                updateMode: s.updateMode === "auto" ? "auto" : "ask",
                autoCheckUpdates:
                  typeof s.autoCheckUpdates === "boolean"
                    ? s.autoCheckUpdates
                    : true,
              })
              .catch(() => undefined);
            void bridge.updater
              .getState()
              .then((st) => {
                if (active && st) setUpdateState(st);
              })
              .catch(() => undefined);
          }
        }

        await loadDiscordInfo(
          s.dryRun,
          touched.has("lastGuildId") ? undefined : s.lastGuildId,
          touched.has("lastCategoryId") ? undefined : s.lastCategoryId,
        );
        await loadHistory();

        if (s.lastFolderPath && !userEditedFolderRef.current) {
          await scanFolder({
            pathOverride: s.lastFolderPath,
            page: 1,
            pageSize: effectivePageSize,
            maxMb: s.maxFileSizeMb,
          });
        }
      } catch {
        if (active) {
          setSseReady(true);
          await loadDiscordInfo(false);
        }
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live SSE subscription (starts immediately after reload reset check so stale finished snapshots never flash)
  useEffect(() => {
    if (!sseReady) return;
    const es = new EventSource("/api/upload/stream");

    es.onopen = () => {
      setSseConnected(true);
    };

    es.onerror = () => {
      setSseConnected(false);
    };

    es.addEventListener("snapshot", (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as UploadJobSnapshot;
        applySnapshot(data);
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener("log", (ev) => {
      try {
        const entry = JSON.parse((ev as MessageEvent).data) as LogEntry;
        setSnapshot((prev) => {
          if (prev.recentLogs.some((item) => item.id === entry.id)) {
            return prev;
          }
          return {
            ...prev,
            recentLogs: [...prev.recentLogs.slice(-399), entry],
          };
        });
      } catch {
        // ignore malformed event
      }
    });

    return () => {
      es.close();
    };
  }, [sseReady, applySnapshot]);

  // Subscribe to Electron autoUpdater live state events when running inside Desktop app
  useEffect(() => {
    const bridge = typeof window !== "undefined" ? window.desktopApp : undefined;
    if (!bridge?.updater?.onStateChange) return;
    return bridge.updater.onStateChange((nextState) => {
      setUpdateState(nextState);
      if (nextState.status === "available" || nextState.status === "downloaded") {
        setUpdateBannerDismissed(false);
      }
    });
  }, []);

  const refreshTokenSource = useCallback(async () => {
    try {
      const res = await fetch("/api/discord/token", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { source?: string };
      setTokenSource(json.source === "saved" ? "saved" : "none");
    } catch {
      // ignore
    }
  }, []);

  const handleUpdateModeChange = async (nextMode: UpdateMode) => {
    userTouchedPrefsRef.current.add("updateMode");
    setUpdateMode(nextMode);
    persistSettings({ updateMode: nextMode });
    await window.desktopApp?.updater
      ?.syncPrefs({ updateMode: nextMode, autoCheckUpdates })
      .catch(() => undefined);
  };

  const handleAutoCheckUpdatesChange = async (enabled: boolean) => {
    userTouchedPrefsRef.current.add("autoCheckUpdates");
    setAutoCheckUpdates(enabled);
    persistSettings({ autoCheckUpdates: enabled });
    await window.desktopApp?.updater
      ?.syncPrefs({ updateMode, autoCheckUpdates: enabled })
      .catch(() => undefined);
  };

  const handleCheckUpdates = async () => {
    setUpdateBannerDismissed(false);
    const bridge = typeof window !== "undefined" ? window.desktopApp : undefined;
    if (bridge?.canAutoInstall && bridge.updater) {
      setUpdateState((prev) => ({ ...prev, status: "checking", error: null }));
      try {
        const next = await bridge.updater.checkForUpdates();
        if (next) setUpdateState(next);
      } catch (err) {
        setUpdateState((prev) => ({
          ...prev,
          status: "error",
          error: err instanceof Error ? err.message : "Update check failed.",
        }));
      }
      return;
    }

    // Portable .zip or Web fallback: check latest GitHub Release via local server API
    setUpdateState((prev) => ({ ...prev, status: "checking", error: null }));
    try {
      const res = await fetch("/api/app/updates", { cache: "no-store" });
      const json = (await res.json()) as AppUpdateState;
      setUpdateState(json);
    } catch (err) {
      setUpdateState((prev) => ({
        ...prev,
        status: "error",
        error: err instanceof Error ? err.message : "Update check failed.",
      }));
    }
  };

  const handleDownloadUpdate = async () => {
    try {
      await window.desktopApp?.updater?.downloadUpdate();
    } catch (err) {
      setUpdateState((prev) => ({
        ...prev,
        status: "error",
        error: err instanceof Error ? err.message : "Download failed.",
      }));
    }
  };

  const handleInstallUpdate = async () => {
    if (isRestartBlocked) return;
    await window.desktopApp?.updater?.quitAndInstall();
  };

  const isRestartBlocked =
    isJobActive ||
    snapshot.powerActionState.status === "countdown" ||
    snapshot.powerActionState.status === "executing";

  const hasUpdateNotification =
    updateState.status === "available" ||
    updateState.status === "downloading" ||
    updateState.status === "downloaded";

  // Keep postUploadAction selector synchronized when reloading onto an active running/paused job
  useEffect(() => {
    if (
      (snapshot.status === "running" || snapshot.status === "paused") &&
      snapshot.config?.postUploadAction
    ) {
      setPostUploadAction(snapshot.config.postUploadAction);
    }
  }, [snapshot.status, snapshot.config?.postUploadAction]);

  // Auto-refresh history & gallery when job finishes
  useEffect(() => {
    const prev = prevJobStatusRef.current;
    prevJobStatusRef.current = snapshot.status;

    const wasRunning =
      prev === "running" || prev === "paused" || prev === "stopping";
    const isNowDone =
      snapshot.status === "completed" ||
      snapshot.status === "cancelled" ||
      snapshot.status === "error";

    if (wasRunning && isNowDone) {
      void loadHistory();
      if (folderPathRef.current) {
        void scanFolder();
      }
    }
  }, [snapshot.status, loadHistory, scanFolder]);

  // Re-scan gallery page smoothly when page, pageSize, filter, or search query changes
  useEffect(() => {
    if (!folderPathRef.current || !scanPage) return;
    const timer = setTimeout(() => {
      void scanFolder({
        page: galleryPage,
        pageSize: galleryPageSize,
        status: statusFilter,
        query: searchQuery,
      });
    }, 120);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galleryPage, galleryPageSize, statusFilter, searchQuery]);

  const handleGalleryPageSizeChange = (next: GalleryPageSize) => {
    userTouchedPrefsRef.current.add("galleryPageSize");
    galleryPageSizeRef.current = next;
    setGalleryPageSize(next);
    setGalleryPage(1);
    try {
      localStorage.setItem(GALLERY_PAGE_SIZE_STORAGE_KEY, String(next));
    } catch {
      // ignore storage errors
    }
    persistSettings({ galleryPageSize: next });
  };

  const handleGalleryDensityChange = (next: GalleryDensity) => {
    userTouchedPrefsRef.current.add("galleryDensity");
    setGalleryDensity(next);
    try {
      localStorage.setItem(GALLERY_DENSITY_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    persistSettings({ galleryDensity: next });
  };

  const handleTogglePreviewCollapsed = () => {
    userTouchedPrefsRef.current.add("previewCollapsed");
    setPreviewCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PREVIEW_COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      persistSettings({ previewCollapsed: next });
      return next;
    });
  };

  const handleToggleBatchParamsExpanded = () => {
    userTouchedPrefsRef.current.add("batchParamsExpanded");
    setBatchParamsExpanded((prev) => {
      const next = !prev;
      persistSettings({ batchParamsExpanded: next });
      return next;
    });
  };

  const handleResetBatchParams = () => {
    const defaults = {
      batchSize: DEFAULT_APP_SETTINGS.batchSize,
      uploadDelayMs: DEFAULT_APP_SETTINGS.uploadDelayMs,
      retryDelayMs: DEFAULT_APP_SETTINGS.retryDelayMs,
      maxRetries: DEFAULT_APP_SETTINGS.maxRetries,
      maxFileSizeMb: DEFAULT_APP_SETTINGS.maxFileSizeMb,
      maxBatchPayloadMb: DEFAULT_APP_SETTINGS.maxBatchPayloadMb,
    };
    for (const k of Object.keys(defaults)) {
      userTouchedPrefsRef.current.add(k);
    }
    setBatchSize(defaults.batchSize);
    setUploadDelayMs(defaults.uploadDelayMs);
    setRetryDelayMs(defaults.retryDelayMs);
    setMaxRetries(defaults.maxRetries);
    setMaxFileSizeMb(defaults.maxFileSizeMb);
    setMaxBatchPayloadMb(defaults.maxBatchPayloadMb);
    persistSettings(defaults);
  };

  const handleHistoryPageSizeChange = (next: 5 | 10 | 20) => {
    userTouchedPrefsRef.current.add("historyPageSize");
    setHistoryPageSize(next);
    persistSettings({ historyPageSize: next });
  };

  const handleLogAutoScrollChange = (next: boolean) => {
    userTouchedPrefsRef.current.add("logAutoScroll");
    setLogAutoScroll(next);
    persistSettings({ logAutoScroll: next });
  };

  const syncLivePowerAction = async (
    nextAction: PostUploadAction,
    nextCountdown: number,
  ) => {
    if (snapshot.status !== "running" && snapshot.status !== "paused") return;
    try {
      const res = await fetch("/api/upload/control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set-post-upload-action",
          postUploadAction: nextAction,
          powerCountdownSeconds: nextCountdown,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.snapshot) {
          applySnapshot(json.snapshot as UploadJobSnapshot);
        }
      }
    } catch {
      // ignore transient errors
    }
  };

  const handlePostUploadActionChange = (nextAction: PostUploadAction) => {
    setPostUploadAction(nextAction);
    void syncLivePowerAction(nextAction, powerCountdownSeconds);
  };

  const handlePowerCountdownSecondsChange = (nextSeconds: number) => {
    const clamped = Math.min(600, Math.max(10, Math.round(nextSeconds)));
    userTouchedPrefsRef.current.add("powerCountdownSeconds");
    setPowerCountdownSeconds(clamped);
    persistSettings({ powerCountdownSeconds: clamped });
    void syncLivePowerAction(postUploadAction, clamped);
  };

  const handleResetPowerCountdownSeconds = () => {
    handlePowerCountdownSecondsChange(
      DEFAULT_APP_SETTINGS.powerCountdownSeconds,
    );
  };

  const handleToggleDryRun = async (next: boolean) => {
    userTouchedPrefsRef.current.add("dryRun");
    setDryRun(next);
    setManualVerifiedChannel(null);
    setManualError(null);
    persistSettings({ dryRun: next });
    await loadDiscordInfo(next, dropdownGuildId, dropdownCategoryId);
  };

  const handleVerifyManualChannel = async (channelId: string) => {
    const trimmed = channelId.trim();
    if (!trimmed) {
      setManualVerifiedChannel(null);
      setManualError(t.manualChannelEmptyError);
      return;
    }

    setVerifyingChannel(true);
    setManualError(null);
    setManualVerifiedChannel(null);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/discord/channels/${encodeURIComponent(trimmed)}?dryRun=${dryRun || globalMockMode}`,
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || t.errVerifyChannel);
      }
      const ch = json.channel as DiscordChannel;
      setManualVerifiedChannel(ch);
    } catch (err) {
      setManualVerifiedChannel(null);
      setManualError(err instanceof Error ? err.message : t.errVerifyChannel);
    } finally {
      setVerifyingChannel(false);
    }
  };

  const handleUpdateConfigField = <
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
  ) => {
    userTouchedPrefsRef.current.add(key);
    switch (key) {
      case "batchSize":
        setBatchSize(value as number);
        persistSettings({ batchSize: value as number });
        break;
      case "uploadDelayMs":
        setUploadDelayMs(value as number);
        persistSettings({ uploadDelayMs: value as number });
        break;
      case "retryDelayMs":
        setRetryDelayMs(value as number);
        persistSettings({ retryDelayMs: value as number });
        break;
      case "maxRetries":
        setMaxRetries(value as number);
        persistSettings({ maxRetries: value as number });
        break;
      case "maxFileSizeMb":
        setMaxFileSizeMb(value as number);
        persistSettings({ maxFileSizeMb: value as number });
        break;
      case "maxBatchPayloadMb":
        setMaxBatchPayloadMb(value as number);
        persistSettings({ maxBatchPayloadMb: value as number });
        break;
      case "moveToUploaded":
        setMoveToUploaded(value as boolean);
        persistSettings({ moveToUploaded: value as boolean });
        break;
    }
  };

  const handleStartUpload = async () => {
    setActionError(null);
    const activeChannelId =
      channelMode === "picker"
        ? dropdownChannelId.trim()
        : manualChannelId.trim();

    if (!activeChannelId) {
      const msg =
        channelMode === "picker"
          ? t.channelNotSelectedError
          : t.manualChannelEmptyError;
      if (channelMode === "picker") {
        setDropdownError(msg);
      } else {
        setManualError(msg);
      }
      setActionError(msg);
      return;
    }

    const activeChannelName =
      channelMode === "picker"
        ? dropdownChannelName || activeChannelId
        : manualVerifiedChannel?.id === activeChannelId
          ? manualVerifiedChannel.name
          : activeChannelId;

    setSubmittingAction(true);
    try {
      const guild =
        channelMode === "picker"
          ? guilds.find((g) => g.id === dropdownGuildId)
          : undefined;
      const res = await fetch("/api/upload/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folderPath,
          channelId: activeChannelId,
          channelName: activeChannelName,
          guildName: guild?.name,
          batchSize,
          uploadDelayMs,
          retryDelayMs,
          maxRetries,
          maxFileSizeMb,
          maxBatchPayloadMb,
          moveToUploaded,
          postUploadAction,
          powerCountdownSeconds,
          dryRun: dryRun || globalMockMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const errMsg = json.error || t.errStartUpload;
        if (channelMode === "manual") {
          setManualVerifiedChannel(null);
          setManualError(errMsg);
        } else {
          setDropdownError(errMsg);
        }
        throw new Error(errMsg);
      }
      if (json.snapshot) {
        applySnapshot(json.snapshot as UploadJobSnapshot);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.errStartUpload);
    } finally {
      setSubmittingAction(false);
    }
  };

  const sendControl = async (
    action:
      | "pause"
      | "resume"
      | "stop"
      | "retry-failed"
      | "cancel-power-action",
  ) => {
    setSubmittingAction(true);
    setActionError(null);
    try {
      const res = await fetch("/api/upload/control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || t.errControlUpload);
      }
      if (json.snapshot) {
        applySnapshot(json.snapshot as UploadJobSnapshot);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t.errControlUpload);
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <HeaderBar
        locale={locale}
        theme={theme}
        onToggleLocale={handleToggleLocale}
        onToggleTheme={handleToggleTheme}
        botInfo={botInfo}
        checkingBot={checkingBot}
        dryRun={dryRun}
        globalMockMode={globalMockMode}
        isJobActive={isJobActive}
        sseConnected={sseConnected}
        hasUpdateNotification={hasUpdateNotification}
        onRefreshBot={() =>
          void loadDiscordInfo(
            dryRun || globalMockMode,
            dropdownGuildId,
            dropdownCategoryId,
          )
        }
        onOpenTokenModal={() => {
          setTokenModalOrigin("header");
          setTokenModalOpen(true);
        }}
        onOpenDocs={() => {
          setDocsInitialSection(null);
          setDocsDrawerOpen(true);
        }}
        onOpenSettings={() => {
          void refreshTokenSource();
          setSettingsDrawerOpen(true);
        }}
      />

      <UpdateBanner
        locale={locale}
        updateState={updateState}
        dismissed={updateBannerDismissed}
        isRestartBlocked={isRestartBlocked}
        onDismiss={() => setUpdateBannerDismissed(true)}
        onDownload={() => void handleDownloadUpdate()}
        onInstall={() => void handleInstallUpdate()}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 lg:px-6">
        {actionError && (
          <div
            data-testid="action-error-banner"
            className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
          >
            {actionError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Left Configuration Sidebar */}
          <ConfigSidebar
            locale={locale}
            folderPath={folderPath}
            onFolderPathChange={(nextPath) => {
              userEditedFolderRef.current = true;
              setFolderPath(nextPath);
            }}
            recentFolders={recentFolders}
            onRemoveRecentFolder={(target) => void handleRemoveRecentFolder(target)}
            onClearRecentFolders={() => void handleClearRecentFolders()}
            scanSummary={scanPage?.summary ?? null}
            scanning={scanning}
            scanError={scanError}
            onScanFolder={(override) => {
              userEditedFolderRef.current = true;
              setGalleryPage(1);
              void scanFolder({
                pathOverride: override,
                page: 1,
                recordRecent: true,
              });
            }}
            onOpenBrowser={() => setBrowserOpen(true)}
            channelMode={channelMode}
            onChannelModeChange={(nextMode) => {
              setChannelMode(nextMode);
              setActionError(null);
            }}
            guilds={guilds}
            categories={categories}
            channels={channels}
            loadingGuilds={loadingGuilds}
            loadingChannels={loadingChannels}
            refreshingChannels={refreshingChannels}
            dropdownGuildId={dropdownGuildId}
            dropdownCategoryId={dropdownCategoryId}
            dropdownChannelId={dropdownChannelId}
            dropdownError={dropdownError}
            onSelectDropdownGuild={(guildId) => {
              userTouchedPrefsRef.current.add("lastGuildId");
              userTouchedPrefsRef.current.add("lastCategoryId");
              setDropdownGuildId(guildId);
              setDropdownCategoryId(CATEGORY_ALL);
              setDropdownError(null);
              setActionError(null);
              persistSettings({
                lastGuildId: guildId,
                lastCategoryId: CATEGORY_ALL,
              });
              void loadChannels(guildId, dryRun || globalMockMode, CATEGORY_ALL);
            }}
            onSelectDropdownCategory={(catId) => {
              userTouchedPrefsRef.current.add("lastCategoryId");
              setDropdownCategoryId(catId);
              // Clear channel selection when changing category so user never uploads to a hidden channel
              setDropdownChannelId("");
              setDropdownChannelName("");
              setDropdownError(null);
              setActionError(null);
              persistSettings({ lastCategoryId: catId });
            }}
            onSelectDropdownChannel={(id, name) => {
              setDropdownChannelId(id);
              setDropdownChannelName(name);
              setDropdownError(null);
              setActionError(null);
            }}
            onRefreshChannels={() => void handleRefreshChannels()}
            manualChannelId={manualChannelId}
            manualVerifiedChannel={manualVerifiedChannel}
            manualError={manualError}
            verifyingChannel={verifyingChannel}
            onManualChannelIdChange={(val) => {
              setManualChannelId(val);
              setManualVerifiedChannel(null);
              setManualError(null);
              setActionError(null);
            }}
            onVerifyManualChannel={handleVerifyManualChannel}
            batchSize={batchSize}
            uploadDelayMs={uploadDelayMs}
            retryDelayMs={retryDelayMs}
            maxRetries={maxRetries}
            maxFileSizeMb={maxFileSizeMb}
            maxBatchPayloadMb={maxBatchPayloadMb}
            batchParamsExpanded={batchParamsExpanded}
            onToggleBatchParamsExpanded={handleToggleBatchParamsExpanded}
            onResetBatchParams={handleResetBatchParams}
            moveToUploaded={moveToUploaded}
            postUploadAction={postUploadAction}
            powerCountdownSeconds={powerCountdownSeconds}
            onPostUploadActionChange={handlePostUploadActionChange}
            dryRun={dryRun || globalMockMode}
            onUpdateConfigField={handleUpdateConfigField}
            snapshot={snapshot}
            submittingAction={submittingAction}
            onStartUpload={() => void handleStartUpload()}
            onPauseUpload={() => void sendControl("pause")}
            onResumeUpload={() => void sendControl("resume")}
            onStopUpload={() => void sendControl("stop")}
            onRetryFailed={() => void sendControl("retry-failed")}
          />

          {/* Right Main Workspace */}
          <div className="min-w-0 space-y-5">
            <ProgressOverview
              locale={locale}
              snapshot={snapshot}
              scanSummary={scanPage?.summary ?? null}
              onCancelPowerAction={() => void sendControl("cancel-power-action")}
            />

            <ActiveBatchPreview
              locale={locale}
              snapshot={snapshot}
              collapsed={previewCollapsed}
              onToggleCollapsed={handleTogglePreviewCollapsed}
              onRetryFailed={() => void sendControl("retry-failed")}
              retrying={submittingAction}
            />

            {/* Tabbed Workspace */}
            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
              <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-4 pt-3 dark:border-[#2a2d3a]">
                <button
                  type="button"
                  data-testid="tab-gallery"
                  onClick={() => setActiveTab("gallery")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition ${
                    activeTab === "gallery"
                      ? "border-[#5865F2] text-[#5865F2] dark:text-indigo-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <Images className="h-4 w-4" />
                  {t.tabGallery}
                  {scanPage && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] dark:bg-[#232630]">
                      {formatNumber(scanPage.summary.totalImages, locale)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="tab-logs"
                  onClick={() => setActiveTab("logs")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition ${
                    activeTab === "logs"
                      ? "border-[#5865F2] text-[#5865F2] dark:text-indigo-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <Terminal className="h-4 w-4" />
                  {t.tabLogs}
                  {snapshot.recentLogs.length > 0 && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] dark:bg-[#232630]">
                      {snapshot.recentLogs.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="tab-history"
                  onClick={() => {
                    setActiveTab("history");
                    void loadHistory();
                  }}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition ${
                    activeTab === "history"
                      ? "border-[#5865F2] text-[#5865F2] dark:text-indigo-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <History className="h-4 w-4" />
                  {t.tabHistory}
                  {history.length > 0 && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] dark:bg-[#232630]">
                      {history.length}
                    </span>
                  )}
                </button>
              </div>

              <div className="p-4">
                {activeTab === "gallery" && (
                  <ImageGalleryTab
                    locale={locale}
                    scanPage={scanPage}
                    liveStatuses={
                      snapshot.config &&
                      scanPage &&
                      snapshot.config.folderPath.toLowerCase() ===
                        scanPage.summary.folderPath.toLowerCase()
                        ? snapshot.fileStatuses
                        : undefined
                    }
                    loading={scanning}
                    statusFilter={statusFilter}
                    searchQuery={searchQuery}
                    pageSize={galleryPageSize}
                    density={galleryDensity}
                    onStatusFilterChange={(next) => {
                      setStatusFilter(next);
                      setGalleryPage(1);
                    }}
                    onSearchQueryChange={(q) => {
                      setSearchQuery(q);
                      setGalleryPage(1);
                    }}
                    onPageChange={setGalleryPage}
                    onPageSizeChange={handleGalleryPageSizeChange}
                    onDensityChange={handleGalleryDensityChange}
                  />
                )}
                {activeTab === "logs" && (
                  <LiveLogTab
                    locale={locale}
                    logs={snapshot.recentLogs}
                    logFileName={snapshot.logFileName}
                    autoScroll={logAutoScroll}
                    onAutoScrollChange={handleLogAutoScrollChange}
                  />
                )}
                {activeTab === "history" && (
                  <HistoryTab
                    locale={locale}
                    history={history}
                    pageSize={historyPageSize}
                    onPageSizeChange={handleHistoryPageSizeChange}
                  />
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      <FolderBrowserModal
        locale={locale}
        open={browserOpen}
        initialPath={folderPath}
        onClose={() => setBrowserOpen(false)}
        onSelect={(selected) => {
          userEditedFolderRef.current = true;
          setFolderPath(selected);
          setGalleryPage(1);
          void scanFolder({
            pathOverride: selected,
            page: 1,
            recordRecent: true,
          });
        }}
      />
      <BotTokenModal
        locale={locale}
        open={tokenModalOpen}
        initialSource={tokenSource}
        onClose={() => {
          setTokenModalOpen(false);
          if (tokenModalOrigin === "settings") {
            setTokenModalOrigin("header");
            void refreshTokenSource();
            setSettingsDrawerOpen(true);
          }
        }}
        onTokenUpdated={() => {
          void refreshTokenSource();
          void loadDiscordInfo(dryRun || globalMockMode);
        }}
        onOpenBotDocs={() => {
          setTokenModalOrigin("header");
          setTokenModalOpen(false);
          setDocsInitialSection("bot-setup");
          setDocsDrawerOpen(true);
        }}
      />

      <DocsDrawer
        locale={locale}
        open={docsDrawerOpen}
        initialSection={docsInitialSection}
        onClose={() => setDocsDrawerOpen(false)}
      />

      <SettingsDrawer
        locale={locale}
        theme={theme}
        open={settingsDrawerOpen}
        onClose={() => setSettingsDrawerOpen(false)}
        onSelectLocale={handleSelectLocale}
        onSelectTheme={handleSelectTheme}
        updateState={updateState}
        updateMode={updateMode}
        autoCheckUpdates={autoCheckUpdates}
        isRestartBlocked={isRestartBlocked}
        onUpdateModeChange={(mode) => void handleUpdateModeChange(mode)}
        onAutoCheckUpdatesChange={(enabled) =>
          void handleAutoCheckUpdatesChange(enabled)
        }
        onCheckUpdates={() => void handleCheckUpdates()}
        onDownloadUpdate={() => void handleDownloadUpdate()}
        onInstallUpdate={() => void handleInstallUpdate()}
        dryRun={dryRun}
        globalMockMode={globalMockMode}
        onToggleDryRun={(next) => void handleToggleDryRun(next)}
        powerCountdownSeconds={powerCountdownSeconds}
        onPowerCountdownSecondsChange={handlePowerCountdownSecondsChange}
        onResetPowerCountdownSeconds={handleResetPowerCountdownSeconds}
        tokenSource={tokenSource}
        isJobActive={isJobActive}
        onOpenTokenModal={() => {
          setTokenModalOrigin("settings");
          setTokenModalOpen(true);
        }}
        dataDir={appDataDir}
        canOpenDataDir={canOpenDataDir}
        onOpenDataDir={() => void window.desktopApp?.openDataDir?.()}
      />

      <AppFooter locale={locale} />
      <BackToTopButton locale={locale} />
    </div>
  );
}
