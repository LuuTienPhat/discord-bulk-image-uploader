import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import {
  clearSavedBotToken,
  getBotTokenStatus,
  normalizeBotTokenInput,
  readSavedBotTokenSync,
  resolveEffectiveBotToken,
  saveBotToken,
} from "@/lib/server/token-store";

describe("token-store", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-token-"));
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("normalizes user token input by trimming and stripping accidental 'Bot ' prefix", () => {
    expect(normalizeBotTokenInput("  abc.def.ghi  ")).toBe("abc.def.ghi");
    expect(normalizeBotTokenInput("Bot abc.def.ghi")).toBe("abc.def.ghi");
    expect(normalizeBotTokenInput("bot   xyz.123")).toBe("xyz.123");
    expect(normalizeBotTokenInput("Bot")).toBe("");
    expect(normalizeBotTokenInput("   ")).toBe("");
  });

  it("uses exclusively saved token from settings storage (never reads env/.env.local)", async () => {
    const prevEnv = process.env.DISCORD_BOT_TOKEN;
    process.env.DISCORD_BOT_TOKEN = "should-be-ignored-env-token";
    try {
      expect(getBotTokenStatus(tempDir)).toEqual({
        hasToken: false,
        source: "none",
      });
      expect(resolveEffectiveBotToken(tempDir)).toBe("");

      await saveBotToken(tempDir, "Bot saved-token-2");
      expect(readSavedBotTokenSync(tempDir)).toBe("saved-token-2");
      expect(resolveEffectiveBotToken(tempDir)).toBe("saved-token-2");
      expect(getBotTokenStatus(tempDir)).toEqual({
        hasToken: true,
        source: "saved",
      });

      await clearSavedBotToken(tempDir);
      expect(readSavedBotTokenSync(tempDir)).toBe("");
      expect(resolveEffectiveBotToken(tempDir)).toBe("");
      expect(getBotTokenStatus(tempDir)).toEqual({
        hasToken: false,
        source: "none",
      });
    } finally {
      if (prevEnv === undefined) delete process.env.DISCORD_BOT_TOKEN;
      else process.env.DISCORD_BOT_TOKEN = prevEnv;
    }
  });

  it("rejects empty tokens when saving", async () => {
    await expect(saveBotToken(tempDir, "   ")).rejects.toThrow();
    await expect(saveBotToken(tempDir, "Bot   ")).rejects.toThrow();
  });
});
