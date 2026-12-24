"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  FlaskConical,
  Hash,
  Loader2,
  Search,
  Terminal,
  X,
} from "lucide-react";
import { LogLevel, RunHistoryRecord } from "@/lib/types";
import { Locale, MESSAGES } from "@/lib/client/i18n";
import { formatDateTime } from "@/lib/client/format";
import { parseLogFileContent, ParsedLogLine } from "@/lib/client/log-parser";

interface HistoryLogModalProps {
  locale: Locale;
  record: RunHistoryRecord | null;
  onClose: () => void;
}

const LEVEL_STYLES: Record<LogLevel, string> = {
  info: "bg-sky-500/15 text-sky-300",
  success: "bg-emerald-500/15 text-emerald-300",
  warn: "bg-amber-500/15 text-amber-300",
  error: "bg-rose-500/15 text-rose-300",
};

export function HistoryLogModal({
  locale,
  record,
  onClose,
}: HistoryLogModalProps) {
  const t = MESSAGES[locale];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawText, setRawText] = useState("");
  const [lines, setLines] = useState<ParsedLogLine[]>([]);
  const [levelFilter, setLevelFilter] = useState<"all" | LogLevel>("all");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!record || !record.logFileName) return;

    let active = true;
    setLoading(true);
    setError(null);
    setRawText("");
    setLines([]);
    setLevelFilter("all");
    setQuery("");
    setCopied(false);

    (async () => {
      try {
        const res = await fetch(
          `/api/history/${encodeURIComponent(record.logFileName)}?inline=true`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          throw new Error(t.historyLogError);
        }
        const text = await res.text();
        if (!active) return;
        setRawText(text);
        setLines(parseLogFileContent(text));
      } catch {
        if (!active) return;
        setError(t.historyLogError);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [record, t.historyLogError]);

  useEffect(() => {
    if (!record) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [record, onClose]);

  const filteredLines = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lines.filter((line) => {
      if (levelFilter !== "all" && line.level !== levelFilter) return false;
      if (
        q &&
        !line.message.toLowerCase().includes(q) &&
        !line.timestamp.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [lines, levelFilter, query]);

  if (!record) return null;

  const handleCopy = async () => {
    if (!rawText) return;
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      data-testid="history-log-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t.historyLogModalTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#2e3240] dark:bg-[#16181f]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-[#2a2d3a]">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-[#5865F2]" />
              <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {t.historyLogModalTitle} — {record.folderName}
              </h3>
              {record.dryRun && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  <FlaskConical className="h-3 w-3" />
                  Dry-Run
                </span>
              )}
              <span className="inline-flex items-center gap-0.5 text-xs text-[#5865F2] dark:text-indigo-300">
                <Hash className="h-3.5 w-3.5" />
                {record.channelName}
              </span>
            </div>
            <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {record.logFileName} · {formatDateTime(record.startedAt, locale)} →{" "}
              {formatDateTime(record.finishedAt, locale)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="history-log-copy-button"
              disabled={!rawText}
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2] hover:text-[#5865F2] disabled:opacity-50 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? t.historyLogCopiedButton : t.historyLogCopyButton}
            </button>

            <a
              href={`/api/history/${encodeURIComponent(record.logFileName)}`}
              download={record.logFileName}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              .log
            </a>

            <button
              type="button"
              data-testid="history-log-close-button"
              onClick={onClose}
              aria-label={t.historyLogCloseAria}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-2.5 dark:border-[#2a2d3a] dark:bg-[#111216]/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "info", "success", "warn", "error"] as const).map(
              (lvl) => (
                <button
                  key={lvl}
                  type="button"
                  data-testid={`history-log-level-${lvl}`}
                  onClick={() => setLevelFilter(lvl)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase transition ${
                    levelFilter === lvl
                      ? "bg-[#5865F2] text-white"
                      : "bg-white text-slate-600 hover:bg-slate-200 dark:bg-[#232630] dark:text-slate-300 dark:hover:bg-[#2c303e]"
                  }`}
                >
                  {lvl === "all" ? `${t.logFilterAll} (${lines.length})` : lvl}
                </button>
              ),
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              data-testid="history-log-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.historyLogSearchPlaceholder}
              className="h-8 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#16181f] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Log Lines Console */}
        <div
          data-testid="history-log-content"
          className="min-h-[300px] flex-1 overflow-y-auto bg-slate-950 p-4 font-mono text-xs text-slate-200 dark:bg-[#0d0e12]"
        >
          {loading ? (
            <div className="flex h-60 items-center justify-center gap-2 text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-[#5865F2]" />
              <span>{t.historyLogLoading}</span>
            </div>
          ) : error ? (
            <div className="flex h-60 flex-col items-center justify-center gap-2 text-rose-400">
              <Terminal className="h-7 w-7 opacity-70" />
              <p>{error}</p>
            </div>
          ) : filteredLines.length === 0 ? (
            <div className="flex h-60 flex-col items-center justify-center gap-2 text-slate-500">
              <Terminal className="h-7 w-7 opacity-50" />
              <p>{t.historyLogEmpty}</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredLines.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-2 rounded-md px-1.5 py-0.5 hover:bg-white/5"
                >
                  {entry.timestamp && (
                    <span className="shrink-0 text-[11px] text-slate-500">
                      [{entry.timestamp}]
                    </span>
                  )}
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
    </div>
  );
}
