import { describe, expect, it, vi } from "vitest";
import {
  DiscordApiError,
  DiscordRateLimitError,
  DiscordRestClient,
  MockDiscordClient,
} from "@/lib/server/discord-transport";

describe("DiscordRestClient", () => {
  it("fetches bot user with Authorization: Bot header", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "999",
          username: "UploaderBot",
          global_name: "Uploader Bot",
          avatar: "abc123",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const client = new DiscordRestClient("test-token-value", mockFetch);
    const info = await client.getBotUser();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://discord.com/api/v10/users/@me");
    expect((init?.headers as Record<string, string>)["Authorization"]).toBe(
      "Bot test-token-value",
    );
    expect(info.connected).toBe(true);
    expect(info.username).toBe("UploaderBot");
    expect(info.avatarUrl).toContain("999/abc123.png");
  });

  it("filters guild channels to text and announcement channels only", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          { id: "1", name: "general", type: 0 },
          { id: "2", name: "voice-chat", type: 2 },
          { id: "3", name: "category", type: 4 },
          { id: "4", name: "announcements", type: 5 },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const client = new DiscordRestClient("test-token", mockFetch);
    const channels = await client.getTextChannels("guild-1");
    expect(channels.map((c) => c.id)).toEqual(["1", "4"]);
  });

  it("builds multipart/form-data with payload_json and files[0..n] and reads proactive rate-limit headers", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "msg-123" }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset-After": "1.5",
        },
      }),
    );

    const client = new DiscordRestClient("test-token", mockFetch);
    const result = await client.sendImageBatch("chan-1", [
      {
        name: "pic1.png",
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        mimeType: "image/png",
      },
      {
        name: "pic2.jpg",
        buffer: Buffer.from([0xff, 0xd8, 0xff]),
        mimeType: "image/jpeg",
      },
    ]);

    expect(result.messageId).toBe("msg-123");
    expect(result.proactiveDelayMs).toBeGreaterThanOrEqual(1500);

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://discord.com/api/v10/channels/chan-1/messages");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBeInstanceOf(FormData);

    const form = init?.body as FormData;
    const payload = JSON.parse(String(form.get("payload_json")));
    expect(payload.attachments).toEqual([
      { id: 0, filename: "pic1.png" },
      { id: 1, filename: "pic2.jpg" },
    ]);
    expect(form.get("files[0]")).toBeTruthy();
    expect(form.get("files[1]")).toBeTruthy();
  });

  it("throws DiscordRateLimitError with retryAfterMs converted from floating-point seconds on HTTP 429", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          message: "You are being rate limited.",
          retry_after: 2.345,
          global: false,
        }),
        { status: 429, headers: { "Content-Type": "application/json" } },
      ),
    );

    const client = new DiscordRestClient("test-token", mockFetch);
    await expect(
      client.sendImageBatch("chan-1", [
        { name: "a.png", buffer: Buffer.from([1]), mimeType: "image/png" },
      ]),
    ).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof DiscordRateLimitError &&
        err.retryAfterMs >= 2345 &&
        err.isGlobal === false
      );
    });
  });

  it("marks 401/403/404/413/40005 as non-retryable DiscordApiError", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 40005,
          message: "Request entity too large",
        }),
        { status: 413, headers: { "Content-Type": "application/json" } },
      ),
    );

    const client = new DiscordRestClient("test-token", mockFetch);
    await expect(
      client.sendImageBatch("chan-1", [
        { name: "huge.png", buffer: Buffer.from([1]), mimeType: "image/png" },
      ]),
    ).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof DiscordApiError &&
        err.status === 413 &&
        err.retryable === false
      );
    });
  });

  it("rejects malformed or voice channels in DiscordRestClient.getChannel()", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "123456789012345678", name: "Voice", type: 2 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const client = new DiscordRestClient("test-token", mockFetch);

    // Malformed non-numeric ID should fail fast without calling Discord
    await expect(client.getChannel("not-a-valid-id")).rejects.toBeInstanceOf(
      DiscordApiError,
    );
    expect(mockFetch).not.toHaveBeenCalled();

    // Voice channel (type 2) cannot receive image messages
    await expect(
      client.getChannel("123456789012345678"),
    ).rejects.toBeInstanceOf(DiscordApiError);
  });

  it("throws 404 DiscordApiError in MockDiscordClient.getChannel() for unknown Channel IDs", async () => {
    const mock = new MockDiscordClient();
    const valid = await mock.getChannel("mock-chan-101");
    expect(valid.name).toBe("kho-anh-chinh");

    await expect(
      mock.getChannel("999999999999999999"),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof DiscordApiError && err.status === 404,
    );
  });

  it("loads 3-level hierarchy (categories, text/announcement channels, and active threads)", async () => {
    const mockFetch = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith("/guilds/guild-1/channels")) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              { id: "cat-1", name: "Art Archive", type: 4, position: 1 },
              { id: "cat-2", name: "General", type: 4, position: 0 },
              { id: "ch-1", name: "gallery", type: 0, position: 1, parent_id: "cat-1" },
              { id: "ch-2", name: "news", type: 5, position: 0, parent_id: "cat-2" },
              { id: "ch-3", name: "voice", type: 2, position: 2, parent_id: "cat-2" },
            ]),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url.endsWith("/guilds/guild-1/threads/active")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              threads: [
                {
                  id: "th-1",
                  name: "december-pack",
                  type: 11,
                  parent_id: "ch-1",
                  guild_id: "guild-1",
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(new Response("Not found", { status: 404 }));
    });

    const client = new DiscordRestClient("test-token", mockFetch);
    const result = await client.getGuildChannelsWithCategories("guild-1");

    expect(result.categories.map((c) => c.id)).toEqual(["cat-2", "cat-1"]);
    expect(result.channels.map((c) => c.id)).toEqual(["ch-2", "ch-1", "th-1"]);
    const thread = result.channels.find((c) => c.id === "th-1");
    expect(thread?.isThread).toBe(true);
    // Thread inherits its parent channel's category id so category filtering includes it!
    expect(thread?.parentId).toBe("cat-1");
    expect(thread?.parentChannelName).toBe("gallery");
  });

  it("returns mock categories and channels including active threads in MockDiscordClient", async () => {
    const mock = new MockDiscordClient();
    const res = await mock.getGuildChannelsWithCategories("mock-guild-1");
    expect(res.categories.length).toBeGreaterThanOrEqual(2);
    expect(res.channels.some((c) => c.isThread)).toBe(true);
  });
});
