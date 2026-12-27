export const ALLOWED_IMAGE_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
] as const;

export type ImageFileStatus =
  | "pending"
  | "uploading"
  | "uploaded"
  | "failed"
  | "oversized";

export type UploadJobStatus =
  | "idle"
  | "running"
  | "paused"
  | "stopping"
  | "completed"
  | "cancelled"
  | "error";

export type LogLevel = "info" | "success" | "warn" | "error";

export type PostUploadAction = "none" | "sleep" | "hibernate" | "shutdown";

export type UpdateMode = "ask" | "auto";

export type AppUpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "downloaded"
  | "error";

export interface AppUpdateState {
  status: AppUpdateStatus;
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string | null;
  releaseNotes?: string | null;
  percent: number;
  bytesPerSecond: number;
  transferred: number;
  total: number;
  canAutoInstall: boolean;
  checkedAt: string | null;
  error?: string | null;
}

export interface DesktopAppBridge {
  isElectron: boolean;
  platform: string;
  version: string;
  canAutoInstall: boolean;
  openDataDir: () => Promise<boolean>;
  setTitle?: (title: string) => void;
  updater: {
    getState: () => Promise<AppUpdateState>;
    syncPrefs: (prefs: {
      updateMode: UpdateMode;
      autoCheckUpdates: boolean;
    }) => Promise<void>;
    checkForUpdates: () => Promise<AppUpdateState>;
    downloadUpdate: () => Promise<void>;
    quitAndInstall: () => Promise<void>;
    onStateChange: (cb: (state: AppUpdateState) => void) => () => void;
  };
}

export interface PowerActionState {
  action: PostUploadAction;
  status:
    | "idle"
    | "countdown"
    | "executing"
    | "executed"
    | "simulated"
    | "cancelled"
    | "failed";
  untilMs: number;
  durationMs: number;
  dryRun: boolean;
  message?: string;
}

export interface ImageItem {
  name: string;
  sizeBytes: number;
  lastModifiedMs: number;
  status: ImageFileStatus;
  inUploadedFolder?: boolean;
  error?: string;
}

export interface FolderScanSummary {
  folderPath: string;
  folderName: string;
  totalImages: number;
  pendingCount: number;
  oversizedCount: number;
  uploadedFolderCount: number;
  totalPendingBytes: number;
  scannedAt: string;
}

export interface FolderScanPage {
  summary: FolderScanSummary;
  items: ImageItem[];
  page: number;
  pageSize: number;
  totalFiltered: number;
  totalPages: number;
}

export interface FolderEntry {
  name: string;
  path: string;
  imageCount: number;
  hasUploadedFolder: boolean;
}

export interface FolderBrowseResult {
  currentPath: string;
  parentPath: string | null;
  drives: string[];
  directories: FolderEntry[];
  imageCountInCurrent: number;
}

export interface DiscordBotInfo {
  connected: boolean;
  mockMode: boolean;
  hasToken: boolean;
  id?: string;
  username?: string;
  globalName?: string | null;
  avatarUrl?: string | null;
  error?: string;
}

export interface DiscordGuild {
  id: string;
  name: string;
  iconUrl: string | null;
}

export interface DiscordCategory {
  id: string;
  name: string;
  position: number;
}

export interface DiscordChannel {
  id: string;
  name: string;
  type: number;
  guildId?: string;
  parentId?: string | null;
  isThread?: boolean;
  parentChannelName?: string;
}

export interface GuildChannelsPayload {
  categories: DiscordCategory[];
  channels: DiscordChannel[];
}

export interface UploadConfig {
  folderPath: string;
  channelId: string;
  channelName?: string;
  guildName?: string;
  batchSize: number;
  uploadDelayMs: number;
  retryDelayMs: number;
  maxRetries: number;
  maxFileSizeMb: number;
  maxBatchPayloadMb: number;
  moveToUploaded: boolean;
  dryRun: boolean;
  postUploadAction?: PostUploadAction;
  /** Optional countdown override in seconds (defaults to 60s; useful for automated tests) */
  powerCountdownSeconds?: number;
  /** Optional fault-injection hook strictly for Dry-Run / automated tests */
  simulateFailureOnBatch?: number;
}

export interface BatchFileRef {
  name: string;
  sizeBytes: number;
}

export interface BatchState {
  batchNumber: number;
  files: BatchFileRef[];
  totalBytes: number;
  status: "pending" | "uploading" | "retrying" | "uploaded" | "failed";
  attempt: number;
  maxAttempts: number;
  error?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  message: string;
}

export interface WaitState {
  kind: "none" | "delay" | "retry" | "rate_limit";
  untilMs: number;
  durationMs: number;
  reason: string;
}

export interface UploadJobSnapshot {
  seq: number;
  jobId: string | null;
  status: UploadJobStatus;
  config: UploadConfig | null;
  startedAt: string | null;
  finishedAt: string | null;
  logFileName: string | null;
  totalImages: number;
  uploadedImages: number;
  failedImages: number;
  oversizedImages: number;
  remainingImages: number;
  totalBatches: number;
  completedBatches: number;
  failedBatches: BatchState[];
  currentBatch: BatchState | null;
  waitState: WaitState;
  powerActionState: PowerActionState;
  imagesPerMinute: number;
  etaSeconds: number | null;
  fileStatuses: Record<string, ImageFileStatus>;
  recentLogs: LogEntry[];
  errorMessage?: string;
}

export interface AppSettings {
  batchSize: number;
  uploadDelayMs: number;
  retryDelayMs: number;
  maxRetries: number;
  maxFileSizeMb: number;
  maxBatchPayloadMb: number;
  moveToUploaded: boolean;
  dryRun: boolean;
  lastFolderPath: string;
  lastGuildId: string;
  lastCategoryId: string;
  lastChannelId: string;
  lastChannelName: string;
  recentFolders: string[];
  updateMode: UpdateMode;
  autoCheckUpdates: boolean;
  powerCountdownSeconds: number;
  locale: "vi" | "en";
  theme: "dark" | "light";
  galleryPageSize: 12 | 24 | 36 | 48;
  galleryDensity: "compact" | "standard" | "large";
  previewCollapsed: boolean;
  batchParamsExpanded: boolean;
  historyPageSize: 5 | 10 | 20;
  logAutoScroll: boolean;
}

export interface RunHistoryRecord {
  id: string;
  startedAt: string;
  finishedAt: string;
  status: UploadJobStatus;
  folderPath: string;
  folderName: string;
  channelId: string;
  channelName: string;
  dryRun: boolean;
  totalImages: number;
  uploadedImages: number;
  failedImages: number;
  oversizedImages: number;
  logFileName: string;
}

export type SSEEvent =
  | { type: "snapshot"; payload: UploadJobSnapshot }
  | { type: "log"; payload: LogEntry }
  | { type: "ping"; payload: { ts: number } };

export const DEFAULT_APP_SETTINGS: AppSettings = {
  batchSize: 10,
  uploadDelayMs: 4000,
  retryDelayMs: 10000,
  maxRetries: 3,
  maxFileSizeMb: 10,
  maxBatchPayloadMb: 100,
  moveToUploaded: true,
  dryRun: false,
  lastFolderPath: "",
  lastGuildId: "",
  lastCategoryId: "__all__",
  lastChannelId: "",
  lastChannelName: "",
  recentFolders: [],
  updateMode: "ask",
  autoCheckUpdates: true,
  powerCountdownSeconds: 60,
  locale: "vi",
  theme: "dark",
  galleryPageSize: 24,
  galleryDensity: "standard",
  previewCollapsed: false,
  batchParamsExpanded: false,
  historyPageSize: 5,
  logAutoScroll: true,
};
