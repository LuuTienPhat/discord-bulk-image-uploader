import {
  DiscordBotInfo,
  DiscordCategory,
  DiscordChannel,
  DiscordGuild,
  GuildChannelsPayload,
} from "@/lib/types";

export interface SendBatchFile {
  name: string;
  buffer: Buffer;
  mimeType: string;
}

export interface SendBatchResult {
  messageId: string;
  proactiveDelayMs: number;
}

export interface DiscordTransport {
  getBotUser(): Promise<DiscordBotInfo>;
  getGuilds(): Promise<DiscordGuild[]>;
  getTextChannels(guildId: string): Promise<DiscordChannel[]>;
  getGuildChannelsWithCategories(guildId: string): Promise<GuildChannelsPayload>;
  getChannel(channelId: string): Promise<DiscordChannel>;
  sendImageBatch(
    channelId: string,
    files: SendBatchFile[],
    signal?: AbortSignal,
    batchNumber?: number,
  ): Promise<SendBatchResult>;
}

export class DiscordRateLimitError extends Error {
  public readonly retryAfterMs: number;
  public readonly isGlobal: boolean;

  constructor(retryAfterMs: number, isGlobal: boolean, message?: string) {
    super(
      message ??
        `Discord rate limit (${isGlobal ? "global" : "route"}): waiting ${Math.ceil(retryAfterMs / 1000)}s`,
    );
    this.name = "DiscordRateLimitError";
    this.retryAfterMs = retryAfterMs;
    this.isGlobal = isGlobal;
  }
}

export class DiscordApiError extends Error {
  public readonly status: number;
  public readonly code?: number;
  public readonly retryable: boolean;

  constructor(
    status: number,
    message: string,
    retryable: boolean,
    code?: number,
  ) {
    super(message);
    this.name = "DiscordApiError";
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

const DISCORD_API_BASE = "https://discord.com/api/v10";
const REQUEST_TIMEOUT_MS = 90_000;
const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 413]);
const DISCORD_SNOWFLAKE_REGEX = /^\d{15,22}$/;
// 0 = GUILD_TEXT, 5 = GUILD_ANNOUNCEMENT, 10/11/12 = Threads
const SENDABLE_TEXT_CHANNEL_TYPES = new Set([0, 5, 10, 11, 12]);

export function isSendableTextChannel(type: number): boolean {
  return SENDABLE_TEXT_CHANNEL_TYPES.has(type);
}

interface DiscordRawUser {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
}

interface DiscordRawGuild {
  id: string;
  name: string;
  icon?: string | null;
}

interface DiscordRawChannel {
  id: string;
  name?: string;
  type: number;
  guild_id?: string;
  position?: number;
  parent_id?: string | null;
}

export class DiscordRestClient implements DiscordTransport {
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;

  constructor(token: string, fetchImpl: typeof fetch = fetch) {
    this.token = token.trim();
    this.fetchImpl = fetchImpl;
  }

  private get authHeaders(): Record<string, string> {
    return {
      Authorization: `Bot ${this.token}`,
      "User-Agent": "DiscordBulkImageUploader/1.0 (Local)",
    };
  }

  private combineSignals(signal?: AbortSignal): AbortSignal {
    const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    return signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  }

  private async parseErrorAndThrow(res: Response): Promise<never> {
    let body: {
      message?: string;
      code?: number;
      retry_after?: number;
      global?: boolean;
    } = {};

    try {
      body = (await res.json()) as typeof body;
    } catch {
      // Non-JSON error body (e.g., Cloudflare HTML)
    }

    if (res.status === 429) {
      const headerSec = Number(res.headers.get("Retry-After") ?? "0");
      const retrySec =
        typeof body.retry_after === "number" && body.retry_after > 0
          ? body.retry_after
          : headerSec > 0
            ? headerSec
            : 5;
      const retryAfterMs = Math.ceil(retrySec * 1000) + 250;
      throw new DiscordRateLimitError(
        retryAfterMs,
        Boolean(body.global),
        body.message,
      );
    }

    const code = typeof body.code === "number" ? body.code : undefined;
    const isPayloadTooLarge = res.status === 413 || code === 40005;
    const retryable =
      !isPayloadTooLarge && !NON_RETRYABLE_STATUSES.has(res.status);
    const detail = body.message || `HTTP ${res.status} ${res.statusText}`;

    throw new DiscordApiError(
      res.status,
      `Discord API error (${res.status}${code ? ` / code ${code}` : ""}): ${detail}`,
      retryable,
      code,
    );
  }

  async getBotUser(): Promise<DiscordBotInfo> {
    if (!this.token) {
      return {
        connected: false,
        mockMode: false,
        hasToken: false,
        error:
          "Discord Bot Token is not configured. Open Settings -> Configure / Change Token.",
      };
    }

    try {
      const res = await this.fetchImpl(`${DISCORD_API_BASE}/users/@me`, {
        headers: this.authHeaders,
        signal: this.combineSignals(),
      });

      if (!res.ok) {
        await this.parseErrorAndThrow(res);
      }

      const data = (await res.json()) as DiscordRawUser;
      const avatarUrl = data.avatar
        ? `https://cdn.discordapp.com/avatars/${data.id}/${data.avatar}.png?size=128`
        : null;

      return {
        connected: true,
        mockMode: false,
        hasToken: true,
        id: data.id,
        username: data.username,
        globalName: data.global_name ?? null,
        avatarUrl,
      };
    } catch (err) {
      return {
        connected: false,
        mockMode: false,
        hasToken: true,
        error:
          err instanceof Error ? err.message : "Unable to connect to Discord.",
      };
    }
  }

  async getGuilds(): Promise<DiscordGuild[]> {
    const res = await this.fetchImpl(
      `${DISCORD_API_BASE}/users/@me/guilds?limit=200`,
      {
        headers: this.authHeaders,
        signal: this.combineSignals(),
      },
    );
    if (!res.ok) await this.parseErrorAndThrow(res);

    const guilds = (await res.json()) as DiscordRawGuild[];
    return guilds
      .map((g) => ({
        id: g.id,
        name: g.name,
        iconUrl: g.icon
          ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=64`
          : null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getGuildChannelsWithCategories(
    guildId: string,
  ): Promise<GuildChannelsPayload> {
    const res = await this.fetchImpl(
      `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/channels`,
      {
        headers: this.authHeaders,
        signal: this.combineSignals(),
      },
    );
    if (!res.ok) await this.parseErrorAndThrow(res);

    const rawChannels = (await res.json()) as DiscordRawChannel[];

    // type 4 = GUILD_CATEGORY
    const categories: DiscordCategory[] = rawChannels
      .filter((c) => c.type === 4)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((c) => ({
        id: c.id,
        name: c.name ?? c.id,
        position: c.position ?? 0,
      }));

    // Lookup map so active threads can inherit their parent channel's category & name
    const channelParentLookup = new Map<
      string,
      { name: string; categoryId: string | null }
    >();
    for (const c of rawChannels) {
      if (c.type !== 4) {
        channelParentLookup.set(c.id, {
          name: c.name ?? c.id,
          categoryId: c.parent_id ?? null,
        });
      }
    }

    // type 0 = GUILD_TEXT, type 5 = GUILD_ANNOUNCEMENT
    const textChannels: DiscordChannel[] = rawChannels
      .filter((c) => c.type === 0 || c.type === 5)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((c) => ({
        id: c.id,
        name: c.name ?? c.id,
        type: c.type,
        guildId: c.guild_id ?? guildId,
        parentId: c.parent_id ?? null,
        isThread: false,
      }));

    // Best-effort fetch of active threads (types 10, 11, 12) so threads also appear under their category
    const activeThreads: DiscordChannel[] = [];
    try {
      const thRes = await this.fetchImpl(
        `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/threads/active`,
        {
          headers: this.authHeaders,
          signal: this.combineSignals(),
        },
      );
      if (thRes.ok) {
        const thBody = (await thRes.json()) as {
          threads?: DiscordRawChannel[];
        };
        const threads = Array.isArray(thBody.threads) ? thBody.threads : [];
        for (const th of threads) {
          if (!isSendableTextChannel(th.type)) continue;
          const parentInfo = th.parent_id
            ? channelParentLookup.get(th.parent_id)
            : undefined;
          activeThreads.push({
            id: th.id,
            name: th.name ?? th.id,
            type: th.type,
            guildId: th.guild_id ?? guildId,
            parentId: parentInfo?.categoryId ?? null,
            isThread: true,
            parentChannelName: parentInfo?.name,
          });
        }
      }
    } catch {
      // Ignore thread fetch error so regular text channels still load cleanly
    }

    return {
      categories,
      channels: [...textChannels, ...activeThreads],
    };
  }

  async getTextChannels(guildId: string): Promise<DiscordChannel[]> {
    const res = await this.fetchImpl(
      `${DISCORD_API_BASE}/guilds/${encodeURIComponent(guildId)}/channels`,
      {
        headers: this.authHeaders,
        signal: this.combineSignals(),
      },
    );
    if (!res.ok) await this.parseErrorAndThrow(res);

    const channels = (await res.json()) as DiscordRawChannel[];
    // type 0 = GUILD_TEXT, type 5 = GUILD_ANNOUNCEMENT
    return channels
      .filter((c) => c.type === 0 || c.type === 5)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((c) => ({
        id: c.id,
        name: c.name ?? c.id,
        type: c.type,
        guildId: c.guild_id ?? guildId,
        parentId: c.parent_id ?? null,
      }));
  }

  async getChannel(channelId: string): Promise<DiscordChannel> {
    const trimmed = channelId.trim();
    if (!DISCORD_SNOWFLAKE_REGEX.test(trimmed)) {
      throw new DiscordApiError(
        400,
        `Invalid Channel ID: "${trimmed}". Discord Channel IDs consist of 15-22 digits.`,
        false,
      );
    }

    const res = await this.fetchImpl(
      `${DISCORD_API_BASE}/channels/${encodeURIComponent(trimmed)}`,
      {
        headers: this.authHeaders,
        signal: this.combineSignals(),
      },
    );
    if (!res.ok) await this.parseErrorAndThrow(res);

    const c = (await res.json()) as DiscordRawChannel;
    if (!isSendableTextChannel(c.type)) {
      throw new DiscordApiError(
        400,
        `Channel #${c.name ?? c.id} does not support image uploads (only text channels and threads are supported).`,
        false,
      );
    }

    return {
      id: c.id,
      name: c.name ?? c.id,
      type: c.type,
      guildId: c.guild_id,
    };
  }

  async sendImageBatch(
    channelId: string,
    files: SendBatchFile[],
    signal?: AbortSignal,
  ): Promise<SendBatchResult> {
    const formData = new FormData();
    formData.append(
      "payload_json",
      JSON.stringify({
        attachments: files.map((file, idx) => ({
          id: idx,
          filename: file.name,
        })),
      }),
    );

    files.forEach((file, idx) => {
      const blob = new Blob([new Uint8Array(file.buffer)], {
        type: file.mimeType,
      });
      formData.append(`files[${idx}]`, blob, file.name);
    });

    const res = await this.fetchImpl(
      `${DISCORD_API_BASE}/channels/${encodeURIComponent(channelId.trim())}/messages`,
      {
        method: "POST",
        headers: this.authHeaders,
        body: formData,
        signal: this.combineSignals(signal),
      },
    );

    if (!res.ok) {
      await this.parseErrorAndThrow(res);
    }

    const body = (await res.json()) as { id?: string };
    const remaining = res.headers.get("X-RateLimit-Remaining");
    const resetAfterSec = Number(res.headers.get("X-RateLimit-Reset-After") ?? "0");
    const proactiveDelayMs =
      remaining === "0" && resetAfterSec > 0
        ? Math.ceil(resetAfterSec * 1000) + 150
        : 0;

    return {
      messageId: body.id ?? "unknown",
      proactiveDelayMs,
    };
  }
}

const MOCK_GUILDS: DiscordGuild[] = [
  { id: "mock-guild-1", name: "Image Archive Server (Dry-Run)", iconUrl: null },
  { id: "mock-guild-2", name: "Internal Sandbox Server (Dry-Run)", iconUrl: null },
];

const MOCK_CATEGORIES: Record<string, DiscordCategory[]> = {
  "mock-guild-1": [
    { id: "mock-cat-1", name: "Image Archive", position: 0 },
    { id: "mock-cat-2", name: "Topic Channels", position: 1 },
  ],
  "mock-guild-2": [
    { id: "mock-cat-3", name: "Sandbox", position: 0 },
  ],
};

const MOCK_CHANNELS: Record<string, DiscordChannel[]> = {
  "mock-guild-1": [
    {
      id: "mock-chan-101",
      name: "kho-anh-chinh",
      type: 0,
      guildId: "mock-guild-1",
      parentId: "mock-cat-1",
      isThread: false,
    },
    {
      id: "mock-chan-102",
      name: "bo-suu-tap-2026",
      type: 0,
      guildId: "mock-guild-1",
      parentId: "mock-cat-2",
      isThread: false,
    },
    {
      id: "mock-thread-301",
      name: "album-thang-12",
      type: 11,
      guildId: "mock-guild-1",
      parentId: "mock-cat-1",
      isThread: true,
      parentChannelName: "kho-anh-chinh",
    },
    {
      id: "mock-chan-uncat",
      name: "chung-khong-danh-muc",
      type: 0,
      guildId: "mock-guild-1",
      parentId: null,
      isThread: false,
    },
  ],
  "mock-guild-2": [
    {
      id: "mock-chan-201",
      name: "sandbox-upload",
      type: 0,
      guildId: "mock-guild-2",
      parentId: "mock-cat-3",
      isThread: false,
    },
  ],
};

export class MockDiscordClient implements DiscordTransport {
  private readonly latencyMs: number;
  private failBatchOnce?: number;
  private failedAlready = false;

  constructor(options: { latencyMs?: number; simulateFailureOnBatch?: number } = {}) {
    this.latencyMs = options.latencyMs ?? 120;
    this.failBatchOnce = options.simulateFailureOnBatch;
  }

  async getBotUser(): Promise<DiscordBotInfo> {
    return {
      connected: true,
      mockMode: true,
      hasToken: true,
      id: "mock-bot-001",
      username: "BulkUploaderBot",
      globalName: "Bulk Uploader (Dry-Run)",
      avatarUrl: null,
    };
  }

  async getGuilds(): Promise<DiscordGuild[]> {
    return MOCK_GUILDS;
  }

  async getTextChannels(guildId: string): Promise<DiscordChannel[]> {
    return MOCK_CHANNELS[guildId] ?? MOCK_CHANNELS["mock-guild-1"];
  }

  async getGuildChannelsWithCategories(
    guildId: string,
  ): Promise<GuildChannelsPayload> {
    return {
      categories: MOCK_CATEGORIES[guildId] ?? MOCK_CATEGORIES["mock-guild-1"],
      channels: MOCK_CHANNELS[guildId] ?? MOCK_CHANNELS["mock-guild-1"],
    };
  }

  async getChannel(channelId: string): Promise<DiscordChannel> {
    const trimmed = channelId.trim();
    const all = Object.values(MOCK_CHANNELS).flat();
    const found = all.find((c) => c.id === trimmed);
    if (found) return found;

    if (trimmed === "mock-voice-999") {
      throw new DiscordApiError(
        400,
        "Voice channels do not support image uploads (only text channels and threads are supported).",
        false,
      );
    }

    throw new DiscordApiError(
      404,
      `Discord channel not found for Channel ID "${trimmed}". Please verify the ID or Bot permissions.`,
      false,
      10003,
    );
  }

  async sendImageBatch(
    _channelId: string,
    files: SendBatchFile[],
    signal?: AbortSignal,
    batchNumber?: number,
  ): Promise<SendBatchResult> {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, this.latencyMs);
      const onAbort = () => {
        clearTimeout(timer);
        reject(new Error("Upload request aborted."));
      };
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener("abort", onAbort, { once: true });
    });

    if (
      this.failBatchOnce &&
      batchNumber === this.failBatchOnce &&
      !this.failedAlready
    ) {
      throw new DiscordApiError(
        503,
        `Simulated transient network error on Batch #${batchNumber} (${files.length} images)`,
        true,
      );
    }

    return {
      messageId: `mock-msg-${Date.now()}`,
      proactiveDelayMs: 0,
    };
  }

  clearSimulatedFailure(): void {
    this.failedAlready = true;
  }
}
