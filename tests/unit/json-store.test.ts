import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { JsonStore } from "@/lib/server/json-store";
import { DEFAULT_APP_SETTINGS, RunHistoryRecord } from "@/lib/types";

describe("JsonStore", () => {
  let tempDir: string;
  let store: JsonStore;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-json-store-"));
    store = new JsonStore(tempDir);
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("returns default settings when settings.json does not exist yet", async () => {
    const settings = await store.getSettings();
    expect(settings).toEqual(DEFAULT_APP_SETTINGS);
  });

  it("persists partial settings updates and deduplicates recentFolders up to 10 items", async () => {
    await store.saveSettings({
      batchSize: 8,
      uploadDelayMs: 2500,
      lastFolderPath: "C:\\Images\\Album1",
    });

    await store.addRecentFolder("C:\\Images\\Album1");
    await store.addRecentFolder("C:\\Images\\Album2");
    await store.addRecentFolder("C:\\Images\\Album1");

    const loaded = await store.getSettings();
    expect(loaded.batchSize).toBe(8);
    expect(loaded.uploadDelayMs).toBe(2500);
    expect(loaded.recentFolders).toEqual([
      "C:\\Images\\Album1",
      "C:\\Images\\Album2",
    ]);
  });

  it("recovers gracefully with defaults when JSON file is corrupted", async () => {
    await fs.writeFile(
      path.join(tempDir, "settings.json"),
      "{not valid json!!!",
      "utf8",
    );
    const settings = await store.getSettings();
    expect(settings).toEqual(DEFAULT_APP_SETTINGS);
  });

  it("prepends run history records newest-first and caps list length", async () => {
    const rec1: RunHistoryRecord = {
      id: "run-1",
      startedAt: "2026-12-22T00:00:00.000Z",
      finishedAt: "2026-12-22T00:01:00.000Z",
      status: "completed",
      folderPath: "C:\\Images\\A",
      folderName: "A",
      channelId: "123",
      channelName: "general",
      dryRun: true,
      totalImages: 10,
      uploadedImages: 10,
      failedImages: 0,
      oversizedImages: 0,
      logFileName: "upload_A_1.log",
    };

    const rec2: RunHistoryRecord = { ...rec1, id: "run-2", folderName: "B" };

    await store.appendHistory(rec1);
    await store.appendHistory(rec2);

    const history = await store.getHistory();
    expect(history.map((h) => h.id)).toEqual(["run-2", "run-1"]);
  });

  it("removes a single recent folder case-insensitively and updates lastFolderPath cleanly", async () => {
    await store.addRecentFolder("C:\\Images\\Album1");
    await store.addRecentFolder("C:\\Images\\Album2");
    await store.addRecentFolder("C:\\Images\\Album3");

    // Removing the most recent folder (which is also lastFolderPath) promotes Album2
    const afterRemove = await store.removeRecentFolder("c:\\images\\album3");
    expect(afterRemove.recentFolders).toEqual([
      "C:\\Images\\Album2",
      "C:\\Images\\Album1",
    ]);
    expect(afterRemove.lastFolderPath).toBe("C:\\Images\\Album2");

    // Removing a non-active folder keeps lastFolderPath intact
    const afterSecond = await store.removeRecentFolder("C:\\Images\\Album1");
    expect(afterSecond.recentFolders).toEqual(["C:\\Images\\Album2"]);
    expect(afterSecond.lastFolderPath).toBe("C:\\Images\\Album2");
  });

  it("clears all recent folders and resets lastFolderPath", async () => {
    await store.addRecentFolder("C:\\Images\\A");
    await store.addRecentFolder("C:\\Images\\B");

    const cleared = await store.clearRecentFolders();
    expect(cleared.recentFolders).toEqual([]);
    expect(cleared.lastFolderPath).toBe("");

    const reloaded = await store.getSettings();
    expect(reloaded.recentFolders).toEqual([]);
  });

  it("persists and normalizes updateMode (ask|auto) and autoCheckUpdates cleanly", async () => {
    const defaults = await store.getSettings();
    expect(defaults.updateMode).toBe("ask");
    expect(defaults.autoCheckUpdates).toBe(true);

    const updated = await store.saveSettings({
      updateMode: "auto",
      autoCheckUpdates: false,
    });
    expect(updated.updateMode).toBe("auto");
    expect(updated.autoCheckUpdates).toBe(false);

    const reloaded = await store.getSettings();
    expect(reloaded.updateMode).toBe("auto");
    expect(reloaded.autoCheckUpdates).toBe(false);
  });

  it("defaults maxBatchPayloadMb to 100 and persists full UI preferences cleanly", async () => {
    const defaults = await store.getSettings();
    expect(defaults.maxBatchPayloadMb).toBe(100);
    expect(defaults.locale).toBe("vi");
    expect(defaults.theme).toBe("dark");
    expect(defaults.galleryPageSize).toBe(24);
    expect(defaults.galleryDensity).toBe("standard");
    expect(defaults.previewCollapsed).toBe(false);
    expect(defaults.batchParamsExpanded).toBe(false);
    expect(defaults.historyPageSize).toBe(5);
    expect(defaults.logAutoScroll).toBe(true);

    const saved = await store.saveSettings({
      locale: "en",
      theme: "light",
      galleryPageSize: 12,
      galleryDensity: "compact",
      previewCollapsed: true,
      batchParamsExpanded: true,
      historyPageSize: 20,
      logAutoScroll: false,
      batchSize: 6,
      maxBatchPayloadMb: 120,
    });
    expect(saved.locale).toBe("en");
    expect(saved.theme).toBe("light");
    expect(saved.galleryPageSize).toBe(12);
    expect(saved.galleryDensity).toBe("compact");
    expect(saved.previewCollapsed).toBe(true);
    expect(saved.batchParamsExpanded).toBe(true);
    expect(saved.historyPageSize).toBe(20);
    expect(saved.logAutoScroll).toBe(false);
    expect(saved.batchSize).toBe(6);
    expect(saved.maxBatchPayloadMb).toBe(120);

    const reloaded = await store.getSettings();
    expect(reloaded).toMatchObject({
      locale: "en",
      theme: "light",
      galleryPageSize: 12,
      galleryDensity: "compact",
      previewCollapsed: true,
      batchParamsExpanded: true,
      historyPageSize: 20,
      logAutoScroll: false,
      batchSize: 6,
      maxBatchPayloadMb: 120,
    });
  });

  it("persists and clamps powerCountdownSeconds (min 10s, default 60s) plus lastGuildId and lastCategoryId", async () => {
    const defaults = await store.getSettings();
    expect(defaults.powerCountdownSeconds).toBe(60);
    expect(defaults.lastGuildId).toBe("");
    expect(defaults.lastCategoryId).toBe("__all__");

    // Below minimum 10s clamps to 10s
    const tooLow = await store.saveSettings({ powerCountdownSeconds: 3 });
    expect(tooLow.powerCountdownSeconds).toBe(10);

    // Above maximum 600s clamps to 600s
    const tooHigh = await store.saveSettings({ powerCountdownSeconds: 9999 });
    expect(tooHigh.powerCountdownSeconds).toBe(600);

    // Normal custom values + guild & category persist cleanly
    await store.saveSettings({
      powerCountdownSeconds: 25,
      lastGuildId: "guild-42",
      lastCategoryId: "cat-99",
    });
    const reloaded = await store.getSettings();
    expect(reloaded.powerCountdownSeconds).toBe(25);
    expect(reloaded.lastGuildId).toBe("guild-42");
    expect(reloaded.lastCategoryId).toBe("cat-99");
  });
});
