import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { LogEntry, LogLevel } from "@/lib/types";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatLocalLogTimestamp(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function formatFileTimestamp(date: Date = new Date()): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}_${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;
}

export class LogWriter {
  public readonly fileName: string;
  public readonly filePath: string;
  private readonly logsDir: string;
  private initialized = false;

  constructor(logsDir: string, folderName: string) {
    this.logsDir = path.resolve(logsDir);
    const safeName =
      folderName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 48) || "folder";
    this.fileName = `upload_${safeName}_${formatFileTimestamp()}.log`;
    this.filePath = path.join(this.logsDir, this.fileName);
  }

  async append(level: LogLevel, message: string): Promise<LogEntry> {
    if (!this.initialized) {
      await fs.mkdir(this.logsDir, { recursive: true });
      this.initialized = true;
    }

    const timestamp = formatLocalLogTimestamp();
    const line = `[${timestamp}] [${level.toUpperCase().padEnd(7)}] ${message}\n`;
    await fs.appendFile(this.filePath, line, "utf8");

    return {
      id: crypto.randomUUID(),
      timestamp,
      level,
      message,
    };
  }
}
