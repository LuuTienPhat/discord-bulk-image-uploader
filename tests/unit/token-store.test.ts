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
    expect(normalizeBotTokenInput("   ")).toBe("");
  });

  it("reports none -> env -> saved priority and reverts cleanly on clear", async () => {
    expect(getBotTokenStatus(tempDir, "")).toEqual({
      hasToken: false,
      source: "none",
    });
    expect(resolveEffectiveBotToken(tempDir, "env-token-1")).toBe("env-token-1");
    expect(getBotTokenStatus(tempDir, "env-token-1")).toEqual({
      hasToken: true,
      source: "env",
    });

    await saveBotToken(tempDir, "Bot saved-token-2");
    expect(readSavedBotTokenSync(tempDir)).toBe("saved-token-2");
    expect(resolveEffectiveBotToken(tempDir, "env-token-1")).toBe(
      "saved-token-2",
    );
    expect(getBotTokenStatus(tempDir, "env-token-1")).toEqual({
      hasToken: true,
      source: "saved",
    });

    await clearSavedBotToken(tempDir);
    expect(readSavedBotTokenSync(tempDir)).toBe("");
    expect(resolveEffectiveBotToken(tempDir, "env-token-1")).toBe("env-token-1");
    expect(getBotTokenStatus(tempDir, "env-token-1")).toEqual({
      hasToken: true,
      source: "env",
    });
  });

  it("rejects empty tokens when saving", async () => {
    await expect(saveBotToken(tempDir, "   ")).rejects.toThrow();
    await expect(saveBotToken(tempDir, "Bot   ")).rejects.toThrow();
  });
});
