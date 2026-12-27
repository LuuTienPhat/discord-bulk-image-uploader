import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import {
  BatchState,
  ImageFileStatus,
  LogEntry,
  LogLevel,
  PostUploadAction,
  PowerActionState,
  RunHistoryRecord,
  SSEEvent,
  UploadConfig,
  UploadJobSnapshot,
  WaitState,
} from "@/lib/types";
import { scanAllFolderImages } from "@/lib/server/folder-scanner";
import { createUploadBatches } from "@/lib/server/batcher";
import {
  DiscordApiError,
  DiscordRateLimitError,
  DiscordTransport,
  isSendableTextChannel,
  MockDiscordClient,
} from "@/lib/server/discord-transport";
import { getImageMimeType } from "@/lib/server/path-security";
import { LogWriter } from "@/lib/server/log-writer";
import { JsonStore } from "@/lib/server/json-store";
import {
  ExecutablePowerAction,
  executeWindowsPowerAction,
} from "@/lib/server/power-actions";

type SSEListener = (event: SSEEvent) => void;

const MAX_RECENT_LOGS = 400;
const MAX_CONSECUTIVE_RATE_LIMITS = 10;
const DEFAULT_POWER_COUNTDOWN_SECONDS = 60;

const EMPTY_WAIT: WaitState = {
  kind: "none",
  untilMs: 0,
  durationMs: 0,
  reason: "",
};

const EMPTY_POWER_STATE: PowerActionState = {
  action: "none",
  status: "idle",
  untilMs: 0,
  durationMs: 0,
  dryRun: false,
};

export interface UploadManagerOptions {
  store: JsonStore;
  logsDir: string;
  createTransport: (config: UploadConfig) => DiscordTransport;
  executePowerAction?: (action: ExecutablePowerAction) => Promise<void>;
}

export class UploadManager {
  private readonly store: JsonStore;
  private readonly logsDir: string;
  private readonly createTransport: (config: UploadConfig) => DiscordTransport;
  private readonly executePowerAction: (
    action: ExecutablePowerAction,
  ) => Promise<void>;
  private readonly listeners = new Set<SSEListener>();
  private readonly pauseInterruptListeners = new Set<() => void>();

  private seq = 0;
  private snapshot: UploadJobSnapshot = this.createEmptySnapshot();
  private logWriter: LogWriter | null = null;
  private activeTransport: DiscordTransport | null = null;
  private abortController: AbortController | null = null;
  private pausePromise: Promise<void> | null = null;
  private pauseResolve: (() => void) | null = null;
  private powerTimer: ReturnType<typeof setTimeout> | null = null;
  private runStartedEpochMs = 0;

  constructor(options: UploadManagerOptions) {
    this.store = options.store;
    this.logsDir = path.resolve(options.logsDir);
    this.createTransport = options.createTransport;
    this.executePowerAction =
      options.executePowerAction ?? executeWindowsPowerAction;
  }

  private createEmptySnapshot(): UploadJobSnapshot {
    return {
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
      waitState: { ...EMPTY_WAIT },
      powerActionState: { ...EMPTY_POWER_STATE },
      imagesPerMinute: 0,
      etaSeconds: null,
      fileStatuses: {},
      recentLogs: [],
    };
  }

  getSnapshot(): UploadJobSnapshot {
    return {
      ...this.snapshot,
      failedBatches: this.snapshot.failedBatches.map((b) => ({
        ...b,
        files: [...b.files],
      })),
      currentBatch: this.snapshot.currentBatch
        ? {
            ...this.snapshot.currentBatch,
            files: [...this.snapshot.currentBatch.files],
          }
        : null,
      waitState: { ...this.snapshot.waitState },
      powerActionState: { ...this.snapshot.powerActionState },
      fileStatuses: { ...this.snapshot.fileStatuses },
      recentLogs: [...this.snapshot.recentLogs],
    };
  }

  subscribe(listener: SSEListener): () => void {
    this.listeners.add(listener);
    listener({ type: "snapshot", payload: this.getSnapshot() });
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitSnapshot(): void {
    this.snapshot.seq = ++this.seq;
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener({ type: "snapshot", payload: snap });
    }
  }

  private async log(level: LogLevel, message: string): Promise<void> {
    let entry: LogEntry;
    if (this.logWriter) {
      entry = await this.logWriter.append(level, message);
    } else {
      entry = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        level,
        message,
      };
    }

    this.snapshot.recentLogs = [
      ...this.snapshot.recentLogs.slice(-(MAX_RECENT_LOGS - 1)),
      entry,
    ];
    for (const listener of this.listeners) {
      listener({ type: "log", payload: entry });
    }
  }

  private updateSpeedAndEta(): void {
    const elapsedMs = Date.now() - this.runStartedEpochMs;
    if (elapsedMs <= 0 || this.snapshot.uploadedImages <= 0) {
      this.snapshot.imagesPerMinute = 0;
      this.snapshot.etaSeconds = null;
      return;
    }

    const imagesPerSec = this.snapshot.uploadedImages / (elapsedMs / 1000);
    this.snapshot.imagesPerMinute = Math.round(imagesPerSec * 60 * 10) / 10;
    this.snapshot.etaSeconds =
      imagesPerSec > 0
        ? Math.ceil(this.snapshot.remainingImages / imagesPerSec)
        : null;
  }

  private clearPowerTimer(): void {
    if (this.powerTimer) {
      clearTimeout(this.powerTimer);
      this.powerTimer = null;
    }
  }

  private async waitInterruptible(
    durationMs: number,
    kind: WaitState["kind"],
    reason: string,
    interruptOnPause = false,
  ): Promise<"completed" | "paused" | "aborted"> {
    if (durationMs <= 0) return "completed";
    const signal = this.abortController?.signal;
    if (signal?.aborted) return "aborted";
    if (interruptOnPause && this.pausePromise) return "paused";

    this.snapshot.waitState = {
      kind,
      durationMs,
      untilMs: Date.now() + durationMs,
      reason,
    };
    this.emitSnapshot();

    const outcome = await new Promise<"completed" | "paused" | "aborted">(
      (resolve) => {
        const cleanup = () => {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
          this.pauseInterruptListeners.delete(onPause);
        };
        const onAbort = () => {
          cleanup();
          resolve("aborted");
        };
        const onPause = () => {
          if (!interruptOnPause) return;
          cleanup();
          resolve("paused");
        };
        const timer = setTimeout(() => {
          cleanup();
          resolve("completed");
        }, durationMs);

        signal?.addEventListener("abort", onAbort, { once: true });
        if (interruptOnPause) {
          this.pauseInterruptListeners.add(onPause);
        }
      },
    );

    this.snapshot.waitState = { ...EMPTY_WAIT };
    this.emitSnapshot();
    return outcome;
  }

  private async waitIfPaused(): Promise<boolean> {
    if (this.abortController?.signal.aborted) return false;
    if (this.pausePromise) {
      await this.pausePromise;
    }
    return !this.abortController?.signal.aborted;
  }

  private async moveFileToUploaded(
    folderPath: string,
    fileName: string,
  ): Promise<string> {
    const uploadedDir = path.join(folderPath, "uploaded");
    await fs.mkdir(uploadedDir, { recursive: true });

    const sourcePath = path.join(folderPath, fileName);
    let destName = fileName;
    let destPath = path.join(uploadedDir, destName);

    const exists = await fs
      .access(destPath)
      .then(() => true)
      .catch(() => false);
    if (exists) {
      const ext = path.extname(fileName);
      const stem = path.basename(fileName, ext);
      destName = `${stem}_${Date.now()}_${crypto.randomBytes(2).toString("hex")}${ext}`;
      destPath = path.join(uploadedDir, destName);
    }

    await fs.rename(sourcePath, destPath);
    return destName;
  }

  async start(rawConfig: UploadConfig): Promise<UploadJobSnapshot> {
    if (
      this.snapshot.status === "running" ||
      this.snapshot.status === "paused" ||
      this.snapshot.status === "stopping"
    ) {
      throw new Error("An upload session is already in progress.");
    }

    const postUploadAction: PostUploadAction =
      rawConfig.postUploadAction === "sleep" ||
      rawConfig.postUploadAction === "hibernate" ||
      rawConfig.postUploadAction === "shutdown"
        ? rawConfig.postUploadAction
        : "none";

    const config: UploadConfig = {
      ...rawConfig,
      folderPath: path.resolve(rawConfig.folderPath.trim()),
      channelId: rawConfig.channelId.trim(),
      batchSize: Math.min(10, Math.max(1, Math.floor(rawConfig.batchSize || 10))),
      uploadDelayMs: Math.max(0, Math.floor(rawConfig.uploadDelayMs ?? 4000)),
      retryDelayMs: Math.max(0, Math.floor(rawConfig.retryDelayMs ?? 10000)),
      maxRetries: Math.min(10, Math.max(1, Math.floor(rawConfig.maxRetries || 3))),
      maxFileSizeMb: Math.max(1, Number(rawConfig.maxFileSizeMb) || 10),
      maxBatchPayloadMb: Math.max(1, Number(rawConfig.maxBatchPayloadMb) || 100),
      postUploadAction,
      powerCountdownSeconds:
        typeof rawConfig.powerCountdownSeconds === "number" &&
        rawConfig.powerCountdownSeconds > 0
          ? rawConfig.powerCountdownSeconds
          : DEFAULT_POWER_COUNTDOWN_SECONDS,
    };

    if (!config.channelId) {
      throw new DiscordApiError(
        400,
        "Please select a Discord channel or enter a Channel ID.",
        false,
      );
    }

    // Verify target channel exists and accepts image attachments BEFORE mutating state or uploading
    const transport = this.createTransport(config);
    const verifiedChannel = await transport.getChannel(config.channelId);
    if (!isSendableTextChannel(verifiedChannel.type)) {
      throw new DiscordApiError(
        400,
        `Channel #${verifiedChannel.name} does not support image uploads (only text channels and threads are supported).`,
        false,
      );
    }
    config.channelName =
      verifiedChannel.name || config.channelName || config.channelId;

    const scan = await scanAllFolderImages(
      config.folderPath,
      config.maxFileSizeMb,
    );

    const eligibleFiles = scan.items.filter(
      (item) => item.status !== "oversized",
    );
    const oversizedItems = scan.items.filter(
      (item) => item.status === "oversized",
    );
    const batches = createUploadBatches(
      eligibleFiles.map((f) => ({ name: f.name, sizeBytes: f.sizeBytes })),
      {
        batchSize: config.batchSize,
        maxBatchPayloadMb: config.maxBatchPayloadMb,
        maxAttempts: config.maxRetries,
      },
    );

    const fileStatuses: Record<string, ImageFileStatus> = {};
    for (const item of scan.items) {
      fileStatuses[item.name] = item.status;
    }

    // Immediately populate Batch #1 so the UI displays its thumbnails on millisecond 0!
    let initialBatch: BatchState | null = null;
    if (batches.length > 0) {
      initialBatch = {
        ...batches[0],
        files: [...batches[0].files],
        status: "uploading",
        attempt: 1,
        maxAttempts: config.maxRetries,
      };
      for (const f of initialBatch.files) {
        fileStatuses[f.name] = "uploading";
      }
    }

    this.clearPowerTimer();
    this.logWriter = new LogWriter(this.logsDir, scan.folderName);
    this.activeTransport = transport;
    this.abortController = new AbortController();
    this.pausePromise = null;
    this.pauseResolve = null;
    this.runStartedEpochMs = Date.now();

    this.snapshot = {
      seq: this.seq,
      jobId: crypto.randomUUID(),
      status: "running",
      config,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      logFileName: this.logWriter.fileName,
      totalImages: eligibleFiles.length,
      uploadedImages: 0,
      failedImages: 0,
      oversizedImages: oversizedItems.length,
      remainingImages: eligibleFiles.length,
      totalBatches: batches.length,
      completedBatches: 0,
      failedBatches: [],
      currentBatch: initialBatch,
      waitState: { ...EMPTY_WAIT },
      powerActionState: { ...EMPTY_POWER_STATE },
      imagesPerMinute: 0,
      etaSeconds: null,
      fileStatuses,
      recentLogs: [],
    };

    await this.store.addRecentFolder(config.folderPath);
    await this.store.saveSettings({
      batchSize: config.batchSize,
      uploadDelayMs: config.uploadDelayMs,
      retryDelayMs: config.retryDelayMs,
      maxRetries: config.maxRetries,
      maxFileSizeMb: config.maxFileSizeMb,
      maxBatchPayloadMb: config.maxBatchPayloadMb,
      moveToUploaded: config.moveToUploaded,
      dryRun: config.dryRun,
      lastChannelId: config.channelId,
      lastChannelName: config.channelName ?? "",
    });

    await this.log(
      "info",
      `Upload session started (${config.dryRun ? "DRY-RUN MODE" : "LIVE MODE"}) — Folder: ${scan.folderName} | ${eligibleFiles.length} valid images (${batches.length} batches), ${oversizedItems.length} oversized (> ${config.maxFileSizeMb} MB).`,
    );

    if (config.dryRun && config.moveToUploaded) {
      await this.log(
        "warn",
        "Dry-Run is active: original local files will remain untouched (not moved to uploaded/).",
      );
    }

    this.emitSnapshot();
    const snapToReturn = this.getSnapshot();

    void this.executeBatches(batches, config, scan.folderName);

    return snapToReturn;
  }

  async retryFailed(): Promise<UploadJobSnapshot> {
    if (
      this.snapshot.status === "running" ||
      this.snapshot.status === "paused" ||
      this.snapshot.status === "stopping"
    ) {
      throw new Error("Cannot retry while an upload session is active.");
    }
    if (!this.snapshot.config || this.snapshot.failedBatches.length === 0) {
      throw new Error("No failed batches available to retry.");
    }

    const config = this.snapshot.config;
    const retryBatches: BatchState[] = this.snapshot.failedBatches.map((b) => ({
      ...b,
      status: "pending",
      attempt: 0,
      maxAttempts: config.maxRetries,
      error: undefined,
    }));

    const retryCount = retryBatches.reduce((sum, b) => sum + b.files.length, 0);
    for (const batch of retryBatches) {
      for (const file of batch.files) {
        this.snapshot.fileStatuses[file.name] = "pending";
      }
    }

    const firstRetryBatch: BatchState = {
      ...retryBatches[0],
      files: [...retryBatches[0].files],
      status: "uploading",
      attempt: 1,
      maxAttempts: config.maxRetries,
    };
    for (const f of firstRetryBatch.files) {
      this.snapshot.fileStatuses[f.name] = "uploading";
    }

    if (this.activeTransport instanceof MockDiscordClient) {
      this.activeTransport.clearSimulatedFailure();
    }

    this.clearPowerTimer();
    this.abortController = new AbortController();
    this.pausePromise = null;
    this.pauseResolve = null;
    this.runStartedEpochMs = Date.now();

    this.snapshot.status = "running";
    this.snapshot.finishedAt = null;
    this.snapshot.failedBatches = [];
    this.snapshot.failedImages = Math.max(
      0,
      this.snapshot.failedImages - retryCount,
    );
    this.snapshot.remainingImages = retryCount;
    this.snapshot.currentBatch = firstRetryBatch;
    this.snapshot.powerActionState = { ...EMPTY_POWER_STATE };
    this.snapshot.errorMessage = undefined;

    await this.log(
      "info",
      `Retrying ${retryBatches.length} failed batch(es) (${retryCount} images)...`,
    );
    this.emitSnapshot();
    const snapToReturn = this.getSnapshot();

    const folderName = path.basename(config.folderPath) || "folder";
    void this.executeBatches(retryBatches, config, folderName);

    return snapToReturn;
  }

  pause(): UploadJobSnapshot {
    if (this.snapshot.status !== "running") {
      return this.getSnapshot();
    }
    this.pausePromise = new Promise<void>((resolve) => {
      this.pauseResolve = resolve;
    });
    this.snapshot.status = "paused";

    // Wake up any inter-batch delay timer immediately so Pause->Resume has zero stale timer lag
    for (const listener of [...this.pauseInterruptListeners]) {
      listener();
    }

    void this.log("warn", "Upload paused by user.");
    this.emitSnapshot();
    return this.getSnapshot();
  }

  resume(): UploadJobSnapshot {
    if (this.snapshot.status !== "paused") {
      return this.getSnapshot();
    }
    this.snapshot.status = "running";
    const resolve = this.pauseResolve;
    this.pausePromise = null;
    this.pauseResolve = null;
    void this.log("info", "Upload resumed.");
    this.emitSnapshot();
    const snapToReturn = this.getSnapshot();
    resolve?.();
    return snapToReturn;
  }

  stop(): UploadJobSnapshot {
    if (
      this.snapshot.status !== "running" &&
      this.snapshot.status !== "paused"
    ) {
      return this.getSnapshot();
    }
    this.clearPowerTimer();
    this.snapshot.status = "stopping";
    this.snapshot.currentBatch = null;
    this.snapshot.waitState = { ...EMPTY_WAIT };
    this.snapshot.powerActionState = { ...EMPTY_POWER_STATE };

    const resolve = this.pauseResolve;
    this.pausePromise = null;
    this.pauseResolve = null;
    resolve?.();

    this.abortController?.abort();
    void this.log("warn", "Stopping upload session...");
    this.emitSnapshot();
    return this.getSnapshot();
  }

  /**
   * Allows updating the post-upload power action (and countdown duration) live
   * while an upload session is running or paused.
   */
  setPostUploadAction(
    action: PostUploadAction,
    countdownSeconds?: number,
  ): UploadJobSnapshot {
    if (
      (this.snapshot.status !== "running" &&
        this.snapshot.status !== "paused") ||
      !this.snapshot.config
    ) {
      return this.getSnapshot();
    }

    const normalized: PostUploadAction =
      action === "sleep" || action === "hibernate" || action === "shutdown"
        ? action
        : "none";

    this.snapshot.config.postUploadAction = normalized;
    if (typeof countdownSeconds === "number" && countdownSeconds > 0) {
      this.snapshot.config.powerCountdownSeconds = countdownSeconds;
    }

    void this.log(
      "info",
      `Updated post-upload power action while running: ${normalized.toUpperCase()}.`,
    );
    this.emitSnapshot();
    return this.getSnapshot();
  }

  cancelPowerAction(): UploadJobSnapshot {
    if (this.snapshot.powerActionState.status !== "countdown") {
      return this.getSnapshot();
    }
    this.clearPowerTimer();
    this.snapshot.powerActionState = {
      ...this.snapshot.powerActionState,
      status: "cancelled",
      untilMs: 0,
      message: "Post-upload power action cancelled by user.",
    };
    void this.log("warn", "Post-upload power countdown cancelled by user.");
    this.emitSnapshot();
    return this.getSnapshot();
  }

  /**
   * Resets finished/cancelled/error dashboard state back to a clean idle snapshot
   * (typically called when the user reloads the page).
   * Never interrupts actively running, paused, stopping jobs, or active power countdowns.
   */
  resetIfIdle(): UploadJobSnapshot {
    const isActiveJob =
      this.snapshot.status === "running" ||
      this.snapshot.status === "paused" ||
      this.snapshot.status === "stopping";
    const isActivePowerAction =
      this.snapshot.powerActionState.status === "countdown" ||
      this.snapshot.powerActionState.status === "executing";

    if (isActiveJob || isActivePowerAction) {
      return this.getSnapshot();
    }

    if (this.snapshot.status === "idle" && this.snapshot.jobId === null) {
      return this.getSnapshot();
    }

    this.clearPowerTimer();
    this.logWriter = null;
    this.activeTransport = null;
    this.abortController = null;
    this.snapshot = this.createEmptySnapshot();
    this.emitSnapshot();
    return this.getSnapshot();
  }

  private schedulePowerAction(
    action: ExecutablePowerAction,
    dryRun: boolean,
    countdownSeconds: number,
  ): void {
    this.clearPowerTimer();
    const durationMs = Math.max(20, Math.round(countdownSeconds * 1000));
    const untilMs = Date.now() + durationMs;

    this.snapshot.powerActionState = {
      action,
      status: "countdown",
      untilMs,
      durationMs,
      dryRun,
    };

    void this.log(
      "warn",
      `Scheduled power action "${action.toUpperCase()}" in ${countdownSeconds}s${dryRun ? " (Dry-Run mode — simulation only, PC will not be affected)" : ""}. Click Cancel to abort.`,
    );
    this.emitSnapshot();

    this.powerTimer = setTimeout(() => {
      this.powerTimer = null;
      void this.runPowerAction(action, dryRun);
    }, durationMs);
  }

  private async runPowerAction(
    action: ExecutablePowerAction,
    dryRun: boolean,
  ): Promise<void> {
    if (this.snapshot.powerActionState.status !== "countdown") {
      return;
    }

    if (dryRun) {
      this.snapshot.powerActionState = {
        ...this.snapshot.powerActionState,
        status: "simulated",
        untilMs: 0,
        message: `Dry-Run: Simulated "${action}" completed (PC was not affected).`,
      };
      await this.log(
        "info",
        `Dry-Run: Simulated "${action}" command completed (PC was not affected).`,
      );
      this.emitSnapshot();
      return;
    }

    this.snapshot.powerActionState = {
      ...this.snapshot.powerActionState,
      status: "executing",
      untilMs: 0,
    };
    await this.log("warn", `Executing system power command: ${action}...`);
    this.emitSnapshot();

    try {
      await this.executePowerAction(action);
      this.snapshot.powerActionState = {
        ...this.snapshot.powerActionState,
        status: "executed",
        untilMs: 0,
        message: `Sent "${action}" command to Windows.`,
      };
      this.emitSnapshot();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to execute power action.";
      this.snapshot.powerActionState = {
        ...this.snapshot.powerActionState,
        status: "failed",
        untilMs: 0,
        message: msg,
      };
      await this.log("error", `Power action execution failed: ${msg}`);
      this.emitSnapshot();
    }
  }

  private async executeBatches(
    batches: BatchState[],
    config: UploadConfig,
    folderName: string,
  ): Promise<void> {
    const transport = this.activeTransport ?? this.createTransport(config);

    try {
      if (batches.length === 0) {
        await this.log(
          "info",
          "No valid pending images found to upload in this folder.",
        );
      }

      for (let idx = 0; idx < batches.length; idx++) {
        // If paused before starting this batch, display this upcoming batch as pending/paused
        if (this.pausePromise && !this.abortController?.signal.aborted) {
          this.snapshot.currentBatch = {
            ...batches[idx],
            files: [...batches[idx].files],
            status: "pending",
            attempt: 0,
            maxAttempts: config.maxRetries,
          };
          this.emitSnapshot();
        }

        const shouldContinue = await this.waitIfPaused();
        if (!shouldContinue) break;

        const batch: BatchState = {
          ...batches[idx],
          files: [...batches[idx].files],
          status: "uploading",
          attempt: 1,
          maxAttempts: config.maxRetries,
        };

        for (const f of batch.files) {
          this.snapshot.fileStatuses[f.name] = "uploading";
        }
        this.snapshot.currentBatch = batch;
        this.emitSnapshot();

        let succeeded = false;
        let rateLimitCount = 0;
        let proactiveDelayMs = 0;

        while (!succeeded && batch.attempt <= config.maxRetries) {
          const canRun = await this.waitIfPaused();
          if (!canRun) break;

          try {
            const namesPreview = batch.files.map((f) => f.name).join(", ");
            await this.log(
              "info",
              `Sending Batch #${batch.batchNumber}/${this.snapshot.totalBatches} (attempt ${batch.attempt}/${config.maxRetries}) — ${batch.files.length} images: ${namesPreview}`,
            );

            const payloadFiles = await Promise.all(
              batch.files.map(async (file) => ({
                name: file.name,
                buffer: await fs.readFile(path.join(config.folderPath, file.name)),
                mimeType: getImageMimeType(file.name),
              })),
            );

            const result = await transport.sendImageBatch(
              config.channelId,
              payloadFiles,
              this.abortController?.signal,
              batch.batchNumber,
            );

            proactiveDelayMs = result.proactiveDelayMs;
            succeeded = true;
            batch.status = "uploaded";
            batch.error = undefined;

            if (config.moveToUploaded && !config.dryRun) {
              for (const file of batch.files) {
                await this.moveFileToUploaded(config.folderPath, file.name);
              }
            }

            for (const file of batch.files) {
              this.snapshot.fileStatuses[file.name] = "uploaded";
            }

            this.snapshot.uploadedImages += batch.files.length;
            this.snapshot.remainingImages = Math.max(
              0,
              this.snapshot.remainingImages - batch.files.length,
            );
            this.snapshot.completedBatches += 1;
            if (!this.abortController?.signal.aborted) {
              this.snapshot.currentBatch = { ...batch };
            }
            this.updateSpeedAndEta();

            await this.log(
              "success",
              `Batch #${batch.batchNumber} succeeded (${batch.files.length} images${config.moveToUploaded && !config.dryRun ? " — moved to uploaded/" : ""}).`,
            );
            this.emitSnapshot();
          } catch (err) {
            if (this.abortController?.signal.aborted) {
              break;
            }

            if (err instanceof DiscordRateLimitError) {
              rateLimitCount++;
              await this.log(
                "warn",
                `Discord Rate Limit (${err.isGlobal ? "global" : "route"}) on Batch #${batch.batchNumber}: waiting ${(err.retryAfterMs / 1000).toFixed(1)}s...`,
              );
              if (rateLimitCount > MAX_CONSECUTIVE_RATE_LIMITS) {
                batch.status = "failed";
                batch.error = err.message;
                break;
              }
              batch.status = "retrying";
              batch.error = err.message;
              this.snapshot.currentBatch = { ...batch };
              this.emitSnapshot();

              const waited = await this.waitInterruptible(
                err.retryAfterMs,
                "rate_limit",
                `Discord Rate Limit — waiting ${(err.retryAfterMs / 1000).toFixed(1)}s`,
              );
              if (waited === "aborted") break;
              batch.status = "uploading";
              this.snapshot.currentBatch = { ...batch };
              this.emitSnapshot();
              continue;
            }

            const message =
              err instanceof Error
                ? err.message
                : "Unknown error while uploading batch.";
            const retryable =
              err instanceof DiscordApiError ? err.retryable : true;

            await this.log(
              "error",
              `Batch #${batch.batchNumber} failed (attempt ${batch.attempt}/${config.maxRetries}): ${message}`,
            );

            if (!retryable || batch.attempt >= config.maxRetries) {
              batch.status = "failed";
              batch.error = message;
              break;
            }

            batch.attempt += 1;
            batch.status = "retrying";
            batch.error = message;
            this.snapshot.currentBatch = { ...batch };
            this.emitSnapshot();

            const waited = await this.waitInterruptible(
              config.retryDelayMs,
              "retry",
              `Retrying Batch #${batch.batchNumber} (attempt ${batch.attempt}/${config.maxRetries})`,
            );
            if (waited === "aborted") break;

            batch.status = "uploading";
            this.snapshot.currentBatch = { ...batch };
            this.emitSnapshot();
          }
        }

        if (this.abortController?.signal.aborted) {
          if (!succeeded) {
            for (const f of batch.files) {
              if (this.snapshot.fileStatuses[f.name] === "uploading") {
                this.snapshot.fileStatuses[f.name] = "pending";
              }
            }
          }
          break;
        }

        if (!succeeded) {
          batch.status = "failed";
          for (const f of batch.files) {
            this.snapshot.fileStatuses[f.name] = "failed";
          }
          this.snapshot.failedImages += batch.files.length;
          this.snapshot.remainingImages = Math.max(
            0,
            this.snapshot.remainingImages - batch.files.length,
          );
          this.snapshot.failedBatches = [
            ...this.snapshot.failedBatches,
            { ...batch },
          ];
          this.snapshot.currentBatch = { ...batch };
          await this.log(
            "warn",
            `Skipped Batch #${batch.batchNumber} after ${batch.attempt} attempt(s) (saved to Failed list for later retry).`,
          );
          this.emitSnapshot();
        }

        const hasMoreBatches = idx < batches.length - 1;
        if (hasMoreBatches && !this.abortController?.signal.aborted) {
          const waitMs = Math.max(config.uploadDelayMs, proactiveDelayMs);
          if (waitMs > 0) {
            const outcome = await this.waitInterruptible(
              waitMs,
              proactiveDelayMs > config.uploadDelayMs ? "rate_limit" : "delay",
              `Waiting ${(waitMs / 1000).toFixed(1)}s before next batch`,
              true, // Allow Pause to interrupt inter-batch delay cleanly!
            );
            if (outcome === "aborted") break;
          }
        }
      }

      const wasCancelled = Boolean(this.abortController?.signal.aborted);
      const finalStatus = wasCancelled ? "cancelled" : "completed";
      const finishedAt = new Date().toISOString();
      this.snapshot.finishedAt = finishedAt;
      this.snapshot.currentBatch = null; // Always close Live Batch Preview on completion/cancel!
      this.snapshot.waitState = { ...EMPTY_WAIT };
      this.snapshot.etaSeconds = 0;

      await this.log(
        wasCancelled ? "warn" : "success",
        wasCancelled
          ? `Upload session stopped — Uploaded: ${this.snapshot.uploadedImages}, Failed: ${this.snapshot.failedImages}, Remaining: ${this.snapshot.remainingImages}.`
          : `Upload session completed — Uploaded: ${this.snapshot.uploadedImages}/${this.snapshot.totalImages} images, Failed: ${this.snapshot.failedImages}.`,
      );

      const liveConfig = this.snapshot.config ?? config;
      await this.saveHistoryRecord(
        liveConfig,
        folderName,
        finalStatus,
        finishedAt,
      );
      this.snapshot.status = finalStatus;
      this.emitSnapshot();

      // Only trigger post-upload power action when completed naturally (NEVER on user Stop!)
      if (
        finalStatus === "completed" &&
        liveConfig.postUploadAction &&
        liveConfig.postUploadAction !== "none"
      ) {
        this.schedulePowerAction(
          liveConfig.postUploadAction,
          liveConfig.dryRun,
          liveConfig.powerCountdownSeconds ?? DEFAULT_POWER_COUNTDOWN_SECONDS,
        );
      }
    } catch (err) {
      const finishedAt = new Date().toISOString();
      this.snapshot.finishedAt = finishedAt;
      this.snapshot.currentBatch = null;
      this.snapshot.waitState = { ...EMPTY_WAIT };
      this.snapshot.errorMessage =
        err instanceof Error
          ? err.message
          : "Fatal error in UploadManager.";
      await this.log("error", this.snapshot.errorMessage);
      await this.saveHistoryRecord(config, folderName, "error", finishedAt);
      this.snapshot.status = "error";
      this.emitSnapshot();
    }
  }

  private async saveHistoryRecord(
    config: UploadConfig,
    folderName: string,
    finalStatus: UploadJobSnapshot["status"],
    finishedAt: string,
  ): Promise<void> {
    if (!this.snapshot.jobId || !this.snapshot.startedAt) return;
    const record: RunHistoryRecord = {
      id: this.snapshot.jobId,
      startedAt: this.snapshot.startedAt,
      finishedAt,
      status: finalStatus,
      folderPath: config.folderPath,
      folderName,
      channelId: config.channelId,
      channelName: config.channelName || config.channelId,
      dryRun: config.dryRun,
      totalImages: this.snapshot.totalImages,
      uploadedImages: this.snapshot.uploadedImages,
      failedImages: this.snapshot.failedImages,
      oversizedImages: this.snapshot.oversizedImages,
      logFileName: this.snapshot.logFileName ?? "",
    };
    await this.store.appendHistory(record);
  }
}
