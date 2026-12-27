import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { UploadManager } from "@/lib/server/upload-manager";
import { JsonStore } from "@/lib/server/json-store";
import {
  DiscordApiError,
  DiscordRateLimitError,
  DiscordTransport,
  SendBatchFile,
  SendBatchResult,
} from "@/lib/server/discord-transport";
import { UploadConfig } from "@/lib/types";

class StubTransport implements DiscordTransport {
  public sentBatches: string[][] = [];
  private failPredicate: (batchCallIndex: number, names: string[]) => Error | null;
  private callCount = 0;

  constructor(
    failPredicate: (batchCallIndex: number, names: string[]) => Error | null = () =>
      null,
  ) {
    this.failPredicate = failPredicate;
  }

  async getBotUser() {
    return { connected: true, mockMode: true, hasToken: true, username: "Stub" };
  }
  async getGuilds() {
    return [];
  }
  async getTextChannels() {
    return [];
  }
  async getGuildChannelsWithCategories() {
    return { categories: [], channels: [] };
  }
  async getChannel(channelId: string) {
    return { id: channelId, name: "test-channel", type: 0 };
  }
  async sendImageBatch(
    _channelId: string,
    files: SendBatchFile[],
  ): Promise<SendBatchResult> {
    this.callCount++;
    const names = files.map((f) => f.name);
    const err = this.failPredicate(this.callCount, names);
    if (err) throw err;
    this.sentBatches.push(names);
    return { messageId: `msg-${this.callCount}`, proactiveDelayMs: 0 };
  }
}

async function waitForStatus(
  manager: UploadManager,
  targets: string[],
  timeoutMs = 5000,
) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (targets.includes(manager.getSnapshot().status)) return;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error(
    `Timed out waiting for status ${targets.join("|")}, got ${manager.getSnapshot().status}`,
  );
}

describe("UploadManager", () => {
  let imageDir: string;
  let dataDir: string;
  let logsDir: string;
  let store: JsonStore;

  beforeEach(async () => {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), "discord-mgr-"));
    imageDir = path.join(base, "images");
    dataDir = path.join(base, "data");
    logsDir = path.join(base, "logs");
    await fs.mkdir(imageDir, { recursive: true });
    store = new JsonStore(dataDir);
  });

  afterEach(async () => {
    const base = path.dirname(imageDir);
    await fs.rm(base, { recursive: true, force: true });
  });

  function baseConfig(overrides: Partial<UploadConfig> = {}): UploadConfig {
    return {
      folderPath: imageDir,
      channelId: "123456",
      channelName: "test-channel",
      batchSize: 2,
      uploadDelayMs: 10,
      retryDelayMs: 10,
      maxRetries: 2,
      maxFileSizeMb: 10,
      maxBatchPayloadMb: 25,
      moveToUploaded: true,
      dryRun: false,
      ...overrides,
    };
  }

  it("uploads batches in order, moves files to uploaded/ (collision-safe), writes log and saves history", async () => {
    for (let i = 1; i <= 5; i++) {
      await fs.writeFile(
        path.join(imageDir, `img_${i}.png`),
        Buffer.from(`img-${i}`),
      );
    }
    // Pre-create collision file in uploaded/
    const uploadedDir = path.join(imageDir, "uploaded");
    await fs.mkdir(uploadedDir);
    await fs.writeFile(path.join(uploadedDir, "img_1.png"), Buffer.from("old"));

    const transport = new StubTransport();
    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    await manager.start(baseConfig());
    await waitForStatus(manager, ["completed"]);

    const snap = manager.getSnapshot();
    expect(snap.uploadedImages).toBe(5);
    expect(snap.failedImages).toBe(0);
    expect(snap.remainingImages).toBe(0);
    expect(transport.sentBatches).toEqual([
      ["img_1.png", "img_2.png"],
      ["img_3.png", "img_4.png"],
      ["img_5.png"],
    ]);

    // Original root dir has no remaining png files
    const remainingRoot = (await fs.readdir(imageDir)).filter((f) =>
      f.endsWith(".png"),
    );
    expect(remainingRoot).toEqual([]);

    // uploaded/ should keep the old img_1.png PLUS all 5 newly moved images = 6 files!
    const uploadedFiles = await fs.readdir(uploadedDir);
    expect(uploadedFiles).toHaveLength(6);

    // Log file exists
    expect(snap.logFileName).toBeTruthy();
    const logContent = await fs.readFile(
      path.join(logsDir, snap.logFileName!),
      "utf8",
    );
    expect(logContent).toContain("img_1.png");

    // History saved
    const history = await store.getHistory();
    expect(history).toHaveLength(1);
    expect(history[0].uploadedImages).toBe(5);
    expect(history[0].status).toBe("completed");
  });

  it("respects maxRetries, records failed batch without blocking remaining batches, and allows retryFailed()", async () => {
    for (let i = 1; i <= 4; i++) {
      await fs.writeFile(path.join(imageDir, `f_${i}.png`), Buffer.from("x"));
    }

    let failBatch1 = true;
    const transport = new StubTransport((_call, names) => {
      if (failBatch1 && names.includes("f_1.png")) {
        return new Error("Simulated transient network error");
      }
      return null;
    });

    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    await manager.start(baseConfig({ maxRetries: 2, moveToUploaded: true }));
    await waitForStatus(manager, ["completed"]);

    const snap1 = manager.getSnapshot();
    // Batch 1 failed (2 images), Batch 2 succeeded (2 images) -> queue was NOT frozen!
    expect(snap1.uploadedImages).toBe(2);
    expect(snap1.failedImages).toBe(2);
    expect(snap1.failedBatches).toHaveLength(1);
    expect(snap1.failedBatches[0].files.map((f) => f.name)).toEqual([
      "f_1.png",
      "f_2.png",
    ]);

    // Now heal network and retryFailed()
    failBatch1 = false;
    await manager.retryFailed();
    await waitForStatus(manager, ["completed"]);

    const snap2 = manager.getSnapshot();
    expect(snap2.uploadedImages).toBe(4);
    expect(snap2.failedImages).toBe(0);
    expect(snap2.failedBatches).toHaveLength(0);
  });

  it("handles HTTP 429 RateLimitError by retrying without consuming permanent failure prematurely", async () => {
    await fs.writeFile(path.join(imageDir, "r_1.png"), Buffer.from("x"));
    let rateLimitedOnce = true;

    const transport = new StubTransport(() => {
      if (rateLimitedOnce) {
        rateLimitedOnce = false;
        return new DiscordRateLimitError(25, false);
      }
      return null;
    });

    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    await manager.start(baseConfig({ maxRetries: 1 }));
    await waitForStatus(manager, ["completed"]);
    expect(manager.getSnapshot().uploadedImages).toBe(1);
    expect(manager.getSnapshot().failedImages).toBe(0);
  });

  it("supports pause(), resume(), and stop() cleanly", async () => {
    for (let i = 1; i <= 6; i++) {
      await fs.writeFile(path.join(imageDir, `p_${i}.png`), Buffer.from("x"));
    }

    const transport = new StubTransport();
    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    await manager.start(baseConfig({ batchSize: 1, uploadDelayMs: 60 }));
    // Pause shortly after starting
    await new Promise((r) => setTimeout(r, 20));
    manager.pause();
    await waitForStatus(manager, ["paused"]);
    const uploadedWhilePaused = manager.getSnapshot().uploadedImages;
    expect(uploadedWhilePaused).toBeLessThan(6);

    // Resume and wait for completion
    manager.resume();
    await waitForStatus(manager, ["completed"]);
    expect(manager.getSnapshot().uploadedImages).toBe(6);
  });

  it("does NOT move user files in Dry-Run mode even when moveToUploaded is checked", async () => {
    await fs.writeFile(path.join(imageDir, "keep_1.png"), Buffer.from("x"));
    await fs.writeFile(path.join(imageDir, "keep_2.png"), Buffer.from("x"));

    const transport = new StubTransport();
    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    await manager.start(baseConfig({ dryRun: true, moveToUploaded: true }));
    await waitForStatus(manager, ["completed"]);

    expect(manager.getSnapshot().uploadedImages).toBe(2);
    const filesInRoot = await fs.readdir(imageDir);
    expect(filesInRoot).toContain("keep_1.png");
    expect(filesInRoot).toContain("keep_2.png");
    expect(filesInRoot).not.toContain("uploaded");
  });

  it("refuses to start upload when Channel ID does not exist and uploads zero files", async () => {
    await fs.writeFile(path.join(imageDir, "stay_1.png"), Buffer.from("x"));

    const transport = new StubTransport();
    transport.getChannel = async () => {
      throw new DiscordApiError(404, "Unknown Channel", false, 10003);
    };

    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    await expect(
      manager.start(baseConfig({ channelId: "999999999999999999" })),
    ).rejects.toBeInstanceOf(DiscordApiError);

    expect(manager.getSnapshot().status).toBe("idle");
    expect(transport.sentBatches).toEqual([]);
    const remaining = await fs.readdir(imageDir);
    expect(remaining).toContain("stay_1.png");
    const history = await store.getHistory();
    expect(history).toEqual([]);
  });

  it("refuses to start upload when target channel is not a text channel (e.g., voice type 2)", async () => {
    await fs.writeFile(path.join(imageDir, "stay_2.png"), Buffer.from("x"));

    const transport = new StubTransport();
    transport.getChannel = async (id) => ({ id, name: "Voice Room", type: 2 });

    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    await expect(manager.start(baseConfig())).rejects.toThrow();
    expect(manager.getSnapshot().status).toBe("idle");
    expect(transport.sentBatches).toEqual([]);
  });

  it("immediately populates Batch #1 on start(), increments monotonic seq, and clears currentBatch on completion", async () => {
    for (let i = 1; i <= 4; i++) {
      await fs.writeFile(path.join(imageDir, `b_${i}.png`), Buffer.from("x"));
    }

    const transport = new StubTransport();
    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    const initialSnap = await manager.start(
      baseConfig({ batchSize: 2, uploadDelayMs: 40 }),
    );
    expect(initialSnap.seq).toBeGreaterThan(0);
    expect(initialSnap.currentBatch).not.toBeNull();
    expect(initialSnap.currentBatch?.batchNumber).toBe(1);
    expect(initialSnap.currentBatch?.files.map((f) => f.name)).toEqual([
      "b_1.png",
      "b_2.png",
    ]);

    await waitForStatus(manager, ["completed"]);
    const doneSnap = manager.getSnapshot();
    expect(doneSnap.seq).toBeGreaterThan(initialSnap.seq);
    expect(doneSnap.currentBatch).toBeNull();
  });

  it("immediately clears currentBatch when stop() is called and keeps it null on cancelled", async () => {
    for (let i = 1; i <= 6; i++) {
      await fs.writeFile(path.join(imageDir, `s_${i}.png`), Buffer.from("x"));
    }

    const transport = new StubTransport();
    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    await manager.start(baseConfig({ batchSize: 1, uploadDelayMs: 120 }));
    await new Promise((r) => setTimeout(r, 25));

    const stoppingSnap = manager.stop();
    expect(stoppingSnap.currentBatch).toBeNull();

    await waitForStatus(manager, ["cancelled"]);
    expect(manager.getSnapshot().currentBatch).toBeNull();
  });

  it("triggers cancellable post-upload power action on completion, simulates in Dry-Run, and skips on stop()", async () => {
    await fs.writeFile(path.join(imageDir, "pw_1.png"), Buffer.from("x"));

    const executed: string[] = [];
    const transport = new StubTransport();
    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
      executePowerAction: async (action) => {
        executed.push(action);
      },
    });

    // 1. Real mode: runs countdown then calls power executor
    await manager.start(
      baseConfig({
        dryRun: false,
        moveToUploaded: false,
        postUploadAction: "sleep",
        powerCountdownSeconds: 0.05,
      }),
    );
    await waitForStatus(manager, ["completed"]);
    await new Promise((r) => setTimeout(r, 120));
    expect(executed).toEqual(["sleep"]);
    expect(manager.getSnapshot().powerActionState.status).toBe("executed");

    // 2. Real mode with cancelPowerAction(): cancels before executing
    await manager.start(
      baseConfig({
        dryRun: false,
        moveToUploaded: false,
        postUploadAction: "shutdown",
        powerCountdownSeconds: 5,
      }),
    );
    await waitForStatus(manager, ["completed"]);
    expect(manager.getSnapshot().powerActionState.status).toBe("countdown");
    manager.cancelPowerAction();
    expect(manager.getSnapshot().powerActionState.status).toBe("cancelled");
    expect(executed).toEqual(["sleep"]); // shutdown was NOT executed

    // 3. Dry-Run mode: simulates without calling real OS power executor
    await manager.start(
      baseConfig({
        dryRun: true,
        postUploadAction: "hibernate",
        powerCountdownSeconds: 0.05,
      }),
    );
    await waitForStatus(manager, ["completed"]);
    await new Promise((r) => setTimeout(r, 120));
    expect(manager.getSnapshot().powerActionState.status).toBe("simulated");
    expect(executed).toEqual(["sleep"]); // still untouched!
  });

  it("resetIfIdle() resets finished/cancelled jobs cleanly with monotonic seq, but preserves running/paused/countdown jobs", async () => {
    for (let i = 1; i <= 4; i++) {
      await fs.writeFile(path.join(imageDir, `r_${i}.png`), Buffer.from("x"));
    }

    const transport = new StubTransport();
    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
    });

    // 1. Complete a job, then call resetIfIdle() -> resets to fresh idle
    await manager.start(baseConfig({ batchSize: 4, uploadDelayMs: 5, moveToUploaded: false }));
    await waitForStatus(manager, ["completed"]);
    const beforeResetSeq = manager.getSnapshot().seq;
    expect(manager.getSnapshot().uploadedImages).toBe(4);
    expect(manager.getSnapshot().recentLogs.length).toBeGreaterThan(0);

    const resetSnap = manager.resetIfIdle();
    expect(resetSnap.status).toBe("idle");
    expect(resetSnap.jobId).toBeNull();
    expect(resetSnap.uploadedImages).toBe(0);
    expect(resetSnap.remainingImages).toBe(0);
    expect(resetSnap.imagesPerMinute).toBe(0);
    expect(resetSnap.etaSeconds).toBeNull();
    expect(resetSnap.recentLogs).toEqual([]);
    expect(resetSnap.fileStatuses).toEqual({});
    expect(resetSnap.seq).toBeGreaterThan(beforeResetSeq);

    // 2. While paused -> resetIfIdle() MUST preserve active job
    await manager.start(baseConfig({ batchSize: 1, uploadDelayMs: 250, moveToUploaded: false }));
    manager.pause();
    expect(manager.getSnapshot().status).toBe("paused");
    const preservedPaused = manager.resetIfIdle();
    expect(preservedPaused.status).toBe("paused");
    expect(preservedPaused.jobId).not.toBeNull();

    // Stop it -> once cancelled, resetIfIdle() resets cleanly
    manager.stop();
    await waitForStatus(manager, ["cancelled"]);
    const resetAfterStop = manager.resetIfIdle();
    expect(resetAfterStop.status).toBe("idle");
    expect(resetAfterStop.jobId).toBeNull();

    // 3. During active post-upload power countdown -> resetIfIdle() MUST preserve countdown
    await manager.start(
      baseConfig({
        batchSize: 4,
        uploadDelayMs: 5,
        moveToUploaded: false,
        dryRun: true,
        postUploadAction: "shutdown",
        powerCountdownSeconds: 10,
      }),
    );
    await waitForStatus(manager, ["completed"]);
    expect(manager.getSnapshot().powerActionState.status).toBe("countdown");
    const preservedCountdown = manager.resetIfIdle();
    expect(preservedCountdown.status).toBe("completed");
    expect(preservedCountdown.powerActionState.status).toBe("countdown");

    // Once countdown is cancelled, resetIfIdle() can reset cleanly
    manager.cancelPowerAction();
    const resetAfterCancelPower = manager.resetIfIdle();
    expect(resetAfterCancelPower.status).toBe("idle");
  });

  it("allows changing postUploadAction live while an upload is running and executes the updated action on completion", async () => {
    for (let i = 1; i <= 4; i++) {
      await fs.writeFile(path.join(imageDir, `live_${i}.png`), Buffer.from("x"));
    }

    const executed: string[] = [];
    const transport = new StubTransport();
    const manager = new UploadManager({
      store,
      logsDir,
      createTransport: () => transport,
      executePowerAction: async (action) => {
        executed.push(action);
      },
    });

    // Start with postUploadAction = "none"
    await manager.start(
      baseConfig({
        batchSize: 1,
        uploadDelayMs: 60,
        moveToUploaded: false,
        dryRun: false,
        postUploadAction: "none",
      }),
    );

    // Change postUploadAction live mid-upload to "sleep" with fast countdown
    const updatedSnap = manager.setPostUploadAction("sleep", 0.05);
    expect(updatedSnap.config?.postUploadAction).toBe("sleep");

    await waitForStatus(manager, ["completed"]);
    await new Promise((r) => setTimeout(r, 120));
    expect(executed).toEqual(["sleep"]);
    expect(manager.getSnapshot().powerActionState.status).toBe("executed");
  });
});
