import fsSync from "fs";
import fs from "fs/promises";
import path from "path";

const TOKEN_FILE_NAME = "bot-token.local";

export type BotTokenSource = "saved" | "env" | "none";

export function normalizeBotTokenInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed.replace(/^bot(?:\s+|$)/i, "").trim();
}

function getTokenFilePath(dataDir: string): string {
  return path.join(path.resolve(dataDir), TOKEN_FILE_NAME);
}

export function readSavedBotTokenSync(dataDir: string): string {
  try {
    const raw = fsSync.readFileSync(getTokenFilePath(dataDir), "utf8");
    return normalizeBotTokenInput(raw);
  } catch {
    return "";
  }
}

export function resolveEffectiveBotToken(
  dataDir: string,
  envToken: string = process.env.DISCORD_BOT_TOKEN ?? "",
): string {
  const saved = readSavedBotTokenSync(dataDir);
  if (saved) return saved;
  return normalizeBotTokenInput(envToken);
}

export function getBotTokenStatus(
  dataDir: string,
  envToken: string = process.env.DISCORD_BOT_TOKEN ?? "",
): { hasToken: boolean; source: BotTokenSource } {
  const saved = readSavedBotTokenSync(dataDir);
  if (saved) {
    return { hasToken: true, source: "saved" };
  }
  const fromEnv = normalizeBotTokenInput(envToken);
  if (fromEnv) {
    return { hasToken: true, source: "env" };
  }
  return { hasToken: false, source: "none" };
}

export async function saveBotToken(
  dataDir: string,
  rawToken: string,
): Promise<void> {
  const normalized = normalizeBotTokenInput(rawToken);
  if (!normalized) {
    throw new Error("Bot Token không được để trống.");
  }

  const resolvedDir = path.resolve(dataDir);
  await fs.mkdir(resolvedDir, { recursive: true });
  const target = getTokenFilePath(resolvedDir);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;

  await fs.writeFile(tmp, `${normalized}\n`, { encoding: "utf8", mode: 0o600 });
  await fs.rename(tmp, target);
}

export async function clearSavedBotToken(dataDir: string): Promise<void> {
  try {
    await fs.unlink(getTokenFilePath(dataDir));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT") throw err;
  }
}
