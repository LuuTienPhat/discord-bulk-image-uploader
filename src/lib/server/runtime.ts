import path from "path";
import { JsonStore } from "@/lib/server/json-store";
import { UploadManager } from "@/lib/server/upload-manager";
import {
  DiscordRestClient,
  DiscordTransport,
  MockDiscordClient,
} from "@/lib/server/discord-transport";
import {
  BotTokenSource,
  getBotTokenStatus,
  resolveEffectiveBotToken,
} from "@/lib/server/token-store";
import { UploadConfig } from "@/lib/types";

declare global {
  var __discordBulkUploadManager: UploadManager | undefined;
  var __discordBulkJsonStore: JsonStore | undefined;
}

export function getDataDir(): string {
  return path.resolve(process.env.APP_DATA_DIR || "./data");
}

export function getLogsDir(): string {
  return path.resolve(process.env.APP_LOGS_DIR || "./logs");
}

export function isGlobalMockMode(): boolean {
  return process.env.DISCORD_MOCK_MODE === "true";
}

export function getDiscordBotToken(): string {
  return resolveEffectiveBotToken(getDataDir());
}

export function getDiscordBotTokenSource(): BotTokenSource {
  return getBotTokenStatus(getDataDir()).source;
}

export function createDiscordTransport(options: {
  dryRun?: boolean;
  simulateFailureOnBatch?: number;
} = {}): DiscordTransport {
  const useMock = Boolean(options.dryRun) || isGlobalMockMode();
  if (useMock) {
    return new MockDiscordClient({
      latencyMs: isGlobalMockMode() ? 80 : 250,
      simulateFailureOnBatch: options.simulateFailureOnBatch,
    });
  }
  return new DiscordRestClient(getDiscordBotToken());
}

export function getJsonStore(): JsonStore {
  if (!globalThis.__discordBulkJsonStore) {
    globalThis.__discordBulkJsonStore = new JsonStore(getDataDir());
  }
  return globalThis.__discordBulkJsonStore;
}

export function getUploadManager(): UploadManager {
  if (!globalThis.__discordBulkUploadManager) {
    globalThis.__discordBulkUploadManager = new UploadManager({
      store: getJsonStore(),
      logsDir: getLogsDir(),
      createTransport: (config: UploadConfig) =>
        createDiscordTransport({
          dryRun: config.dryRun,
          simulateFailureOnBatch: config.simulateFailureOnBatch,
        }),
    });
  }
  return globalThis.__discordBulkUploadManager;
}
