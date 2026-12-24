import { LogLevel } from "@/lib/types";

export interface ParsedLogLine {
  id: number;
  timestamp: string;
  level: LogLevel;
  message: string;
}

const LOG_LINE_PATTERN =
  /^\[([^\]]+)\]\s+\[(INFO|SUCCESS|WARN|ERROR)\s*\]\s*(.*)$/i;

export function parseLogFileContent(raw: string): ParsedLogLine[] {
  if (!raw || !raw.trim()) return [];
  const lines = raw.split(/\r?\n/);
  const parsed: ParsedLogLine[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const match = LOG_LINE_PATTERN.exec(line);
    if (match) {
      const levelRaw = match[2].toLowerCase();
      const level: LogLevel =
        levelRaw === "success" ||
        levelRaw === "warn" ||
        levelRaw === "error"
          ? levelRaw
          : "info";
      parsed.push({
        id: i + 1,
        timestamp: match[1].trim(),
        level,
        message: match[3],
      });
    } else {
      parsed.push({
        id: i + 1,
        timestamp: "",
        level: "info",
        message: line,
      });
    }
  }

  return parsed;
}
