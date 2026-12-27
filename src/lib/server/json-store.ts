import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  RunHistoryRecord,
} from "@/lib/types";

const MAX_RECENT_FOLDERS = 10;
const MAX_HISTORY_RECORDS = 100;
const VALID_GALLERY_PAGE_SIZES = [12, 24, 36, 48] as const;
const VALID_HISTORY_PAGE_SIZES = [5, 10, 20] as const;

function normalizeGalleryPageSize(raw: unknown): 12 | 24 | 36 | 48 {
  const n = Number(raw);
  return (VALID_GALLERY_PAGE_SIZES as readonly number[]).includes(n)
    ? (n as 12 | 24 | 36 | 48)
    : 24;
}

function normalizeHistoryPageSize(raw: unknown): 5 | 10 | 20 {
  const n = Number(raw);
  return (VALID_HISTORY_PAGE_SIZES as readonly number[]).includes(n)
    ? (n as 5 | 10 | 20)
    : 5;
}

function normalizePowerCountdownSeconds(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return 60;
  return Math.min(600, Math.max(10, n));
}

function normalizeCategoryId(raw: unknown): string {
  return typeof raw === "string" && raw.trim().length > 0
    ? raw.trim()
    : "__all__";
}

function normalizeGalleryDensity(
  raw: unknown,
): "compact" | "standard" | "large" {
  if (raw === "compact" || raw === "standard" || raw === "large") {
    return raw;
  }
  return "standard";
}

export class JsonStore {
  private readonly dataDir: string;
  private readonly settingsPath: string;
  private readonly historyPath: string;

  constructor(dataDir: string) {
    this.dataDir = path.resolve(dataDir);
    this.settingsPath = path.join(this.dataDir, "settings.json");
    this.historyPath = path.join(this.dataDir, "history.json");
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
  }

  private async readJsonSafe<T>(filePath: string, fallback: T): Promise<T> {
    try {
      const raw = await fs.readFile(filePath, "utf8");
      if (!raw.trim()) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  private async writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
    await this.ensureDir();
    const tmpPath = `${filePath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmpPath, filePath);
  }

  async getSettings(): Promise<AppSettings> {
    const stored = await this.readJsonSafe<Partial<AppSettings>>(
      this.settingsPath,
      {},
    );
    return {
      ...DEFAULT_APP_SETTINGS,
      ...stored,
      recentFolders: Array.isArray(stored.recentFolders)
        ? stored.recentFolders.filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0,
          )
        : [],
      updateMode: stored.updateMode === "auto" ? "auto" : "ask",
      autoCheckUpdates:
        typeof stored.autoCheckUpdates === "boolean"
          ? stored.autoCheckUpdates
          : true,
      lastGuildId:
        typeof stored.lastGuildId === "string" ? stored.lastGuildId.trim() : "",
      lastCategoryId: normalizeCategoryId(stored.lastCategoryId),
      powerCountdownSeconds: normalizePowerCountdownSeconds(
        stored.powerCountdownSeconds,
      ),
      locale: stored.locale === "en" ? "en" : "vi",
      theme: stored.theme === "light" ? "light" : "dark",
      galleryPageSize: normalizeGalleryPageSize(stored.galleryPageSize),
      galleryDensity: normalizeGalleryDensity(stored.galleryDensity),
      previewCollapsed: Boolean(stored.previewCollapsed),
      batchParamsExpanded: Boolean(stored.batchParamsExpanded),
      historyPageSize: normalizeHistoryPageSize(stored.historyPageSize),
      logAutoScroll:
        typeof stored.logAutoScroll === "boolean"
          ? stored.logAutoScroll
          : true,
    };
  }

  async saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    const current = await this.getSettings();
    const merged: AppSettings = {
      ...current,
      ...partial,
      batchSize: Math.min(
        10,
        Math.max(1, Number(partial.batchSize ?? current.batchSize) || 10),
      ),
      uploadDelayMs: Math.max(
        0,
        Number(partial.uploadDelayMs ?? current.uploadDelayMs) || 0,
      ),
      retryDelayMs: Math.max(
        0,
        Number(partial.retryDelayMs ?? current.retryDelayMs) || 0,
      ),
      maxRetries: Math.min(
        10,
        Math.max(1, Number(partial.maxRetries ?? current.maxRetries) || 3),
      ),
      maxFileSizeMb: Math.min(
        100,
        Math.max(1, Number(partial.maxFileSizeMb ?? current.maxFileSizeMb) || 10),
      ),
      maxBatchPayloadMb: Math.min(
        200,
        Math.max(
          1,
          Number(partial.maxBatchPayloadMb ?? current.maxBatchPayloadMb) || 100,
        ),
      ),
      updateMode:
        (partial.updateMode ?? current.updateMode) === "auto" ? "auto" : "ask",
      autoCheckUpdates:
        typeof partial.autoCheckUpdates === "boolean"
          ? partial.autoCheckUpdates
          : current.autoCheckUpdates,
      lastGuildId:
        typeof partial.lastGuildId === "string"
          ? partial.lastGuildId.trim()
          : current.lastGuildId,
      lastCategoryId:
        partial.lastCategoryId !== undefined
          ? normalizeCategoryId(partial.lastCategoryId)
          : current.lastCategoryId,
      powerCountdownSeconds:
        partial.powerCountdownSeconds !== undefined
          ? normalizePowerCountdownSeconds(partial.powerCountdownSeconds)
          : current.powerCountdownSeconds,
      locale: (partial.locale ?? current.locale) === "en" ? "en" : "vi",
      theme: (partial.theme ?? current.theme) === "light" ? "light" : "dark",
      galleryPageSize: normalizeGalleryPageSize(
        partial.galleryPageSize ?? current.galleryPageSize,
      ),
      galleryDensity: normalizeGalleryDensity(
        partial.galleryDensity ?? current.galleryDensity,
      ),
      previewCollapsed:
        typeof partial.previewCollapsed === "boolean"
          ? partial.previewCollapsed
          : current.previewCollapsed,
      batchParamsExpanded:
        typeof partial.batchParamsExpanded === "boolean"
          ? partial.batchParamsExpanded
          : current.batchParamsExpanded,
      historyPageSize: normalizeHistoryPageSize(
        partial.historyPageSize ?? current.historyPageSize,
      ),
      logAutoScroll:
        typeof partial.logAutoScroll === "boolean"
          ? partial.logAutoScroll
          : current.logAutoScroll,
    };
    await this.writeJsonAtomic(this.settingsPath, merged);
    return merged;
  }

  async addRecentFolder(folderPath: string): Promise<AppSettings> {
    const trimmed = folderPath.trim();
    if (!trimmed) return this.getSettings();

    const current = await this.getSettings();
    const lowerTarget = trimmed.toLowerCase();
    const deduped = [
      trimmed,
      ...current.recentFolders.filter((f) => f.toLowerCase() !== lowerTarget),
    ].slice(0, MAX_RECENT_FOLDERS);

    return this.saveSettings({
      lastFolderPath: trimmed,
      recentFolders: deduped,
    });
  }

  async removeRecentFolder(folderPath: string): Promise<AppSettings> {
    const trimmed = folderPath.trim();
    const current = await this.getSettings();
    if (!trimmed) return current;

    const lowerTarget = trimmed.toLowerCase();
    const remaining = current.recentFolders.filter(
      (f) => f.toLowerCase() !== lowerTarget,
    );
    const nextLastFolder =
      current.lastFolderPath.trim().toLowerCase() === lowerTarget
        ? (remaining[0] ?? "")
        : current.lastFolderPath;

    return this.saveSettings({
      lastFolderPath: nextLastFolder,
      recentFolders: remaining,
    });
  }

  async clearRecentFolders(): Promise<AppSettings> {
    return this.saveSettings({
      lastFolderPath: "",
      recentFolders: [],
    });
  }

  async getHistory(): Promise<RunHistoryRecord[]> {
    const items = await this.readJsonSafe<RunHistoryRecord[]>(
      this.historyPath,
      [],
    );
    return Array.isArray(items) ? items : [];
  }

  async appendHistory(record: RunHistoryRecord): Promise<RunHistoryRecord[]> {
    const existing = await this.getHistory();
    const filtered = existing.filter((item) => item.id !== record.id);
    const updated = [record, ...filtered].slice(0, MAX_HISTORY_RECORDS);
    await this.writeJsonAtomic(this.historyPath, updated);
    return updated;
  }
}
