"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Terminal } from "lucide-react";
import { LogEntry, LogLevel } from "@/lib/types";
import { Locale, MESSAGES } from "@/lib/client/i18n";

interface LiveLogTabProps {
  locale: Locale;
  logs: LogEntry[];
  logFileName: string | null;
  autoScroll: boolean;
  onAutoScrollChange: (next: boolean) => void;
}

const LEVEL_STYLES: Record<LogLevel, string> = {
  info: "bg-sky-500/15 text-sky-600 dark:text-sky-300",
  success: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  warn: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  error: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

export function LiveLogTab({
  locale,
  logs,
  logFileName,
  autoScroll,
  onAutoScrollChange,
}: LiveLogTabProps) {
  const [levelFilter, setLevelFilter] = useState<"all" | LogLevel>("all");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const t = MESSAGES[locale];

  const visibleLogs =
    levelFilter === "all"
      ? logs
      : logs.filter((entry) => entry.level === levelFilter);

  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [visibleLogs.length, autoScroll]);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "info", "success", "warn", "error"] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold uppercase transition ${
                levelFilter === lvl
                  ? "bg-[#5865F2] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#232630] dark:text-slate-300"
              }`}
            >
              {lvl === "all" ? `${t.logFilterAll} (${logs.length})` : lvl}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              data-testid="live-log-autoscroll-checkbox"
              checked={autoScroll}
              onChange={(e) => onAutoScrollChange(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#5865F2]"
            />
            {t.logAutoScroll}
          </label>

          {logFileName && (
            <a
              href={`/api/history/${encodeURIComponent(logFileName)}`}
              download={logFileName}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              {t.downloadLog}
            </a>
          )}
        </div>
      </div>

      {/* Console Box */}
      <div
        ref={containerRef}
        data-testid="live-log-container"
        className="h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-950 p-3.5 font-mono text-xs text-slate-200 dark:border-[#2a2d3a] dark:bg-[#0d0e12]"
      >
        {visibleLogs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-500">
            <Terminal className="h-7 w-7 opacity-50" />
            <p>{t.noLogsYet}</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {visibleLogs.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2 rounded-md px-1.5 py-0.5 hover:bg-white/5"
              >
                <span className="shrink-0 text-[11px] text-slate-500">
                  [{entry.timestamp}]
                </span>
                <span
                  className={`w-16 shrink-0 rounded px-1.5 py-0.5 text-center text-[10px] font-bold uppercase ${LEVEL_STYLES[entry.level]}`}
                >
                  {entry.level}
                </span>
                <span className="min-w-0 flex-1 break-words leading-relaxed text-slate-100">
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
