"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Locale, MESSAGES } from "@/lib/client/i18n";

interface BotTokenModalProps {
  locale: Locale;
  open: boolean;
  initialSource?: "saved" | "none";
  onClose: () => void;
  onTokenUpdated: () => void;
  onOpenBotDocs?: () => void;
}

type TokenSource = "saved" | "none";

export function BotTokenModal({
  locale,
  open,
  initialSource = "none",
  onClose,
  onTokenUpdated,
  onOpenBotDocs,
}: BotTokenModalProps) {
  const t = MESSAGES[locale];
  const [tokenInput, setTokenInput] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [source, setSource] = useState<TokenSource>(initialSource);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const confirmingDeleteRef = useRef(confirmingDelete);
  confirmingDeleteRef.current = confirmingDelete;
  const initialSourceRef = useRef(initialSource);
  initialSourceRef.current = initialSource;

  useEffect(() => {
    if (!open) return;
    setTokenInput("");
    setShowToken(false);
    setConfirmingDelete(false);
    setSource(initialSourceRef.current);
    setError(null);
    setSuccessMsg(null);

    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/discord/token", { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = (await res.json()) as { source?: string };
        setSource(json.source === "saved" ? "saved" : "none");
      } catch {
        // ignore
      }
    })();

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        if (confirmingDeleteRef.current) {
          setConfirmingDelete(false);
        } else {
          onCloseRef.current();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const hasSavedToken = source === "saved";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasSavedToken) return;
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/discord/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Không thể xác minh Bot Token.");
      }
      setSource("saved");
      setTokenInput("");
      setConfirmingDelete(false);
      setSuccessMsg(t.botTokenSavedSuccess);
      onTokenUpdated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Lỗi khi lưu Discord Bot Token.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setError(null);
    setSuccessMsg(null);
    setClearing(true);
    try {
      const res = await fetch("/api/discord/token", { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Không thể xóa Token đã lưu.");
      }
      setSource(json.source === "saved" ? "saved" : "none");
      setConfirmingDelete(false);
      setSuccessMsg(t.botTokenClearedSuccess);
      onTokenUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi khi xóa Token.");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      data-testid="bot-token-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t.botTokenModalTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#2e3240] dark:bg-[#16181f]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-[#2a2d3a]">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#5865F2]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.botTokenModalTitle}
            </h3>
          </div>
          <button
            type="button"
            data-testid="bot-token-close-button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {t.botTokenModalDesc}
          </p>

          <div
            data-testid="bot-token-status-box"
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              hasSavedToken
                ? "border-emerald-500/35 bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-300"
                : "border-slate-200 bg-slate-50 text-slate-700 dark:border-[#2a2d3a] dark:bg-[#111216] dark:text-slate-300"
            }`}
          >
            {hasSavedToken && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            )}
            <span>
              {hasSavedToken ? t.botTokenStatusSaved : t.botTokenStatusNone}
            </span>
          </div>

          {!hasSavedToken && (
            <div className="space-y-1.5">
              <label
                htmlFor="bot-token-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                {t.botTokenInputLabel}
              </label>
              <div className="relative">
                <input
                  id="bot-token-input"
                  data-testid="bot-token-input"
                  type={showToken ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder={t.botTokenInputPlaceholder}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 pl-3.5 pr-10 font-mono text-xs text-slate-900 outline-none focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showToken ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {hasSavedToken && confirmingDelete && (
            <div
              data-testid="bot-token-confirm-delete-box"
              className="space-y-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <div className="space-y-1">
                  <p className="font-bold text-rose-700 dark:text-rose-200">
                    {t.botTokenConfirmDeleteTitle}
                  </p>
                  <p className="leading-relaxed text-rose-600/90 dark:text-rose-300/90">
                    {t.botTokenConfirmDeleteDesc}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  data-testid="bot-token-cancel-delete-button"
                  disabled={clearing}
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
                >
                  {t.botTokenCancelDeleteButton}
                </button>
                <button
                  type="button"
                  data-testid="bot-token-confirm-delete-button"
                  disabled={clearing}
                  onClick={() => void handleClear()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"
                >
                  {clearing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  {t.botTokenConfirmDeleteButton}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              data-testid="bot-token-error"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div
              data-testid="bot-token-success"
              className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-[11px] leading-relaxed text-slate-500 dark:border-[#2a2d3a] dark:bg-[#14161c] dark:text-slate-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            <div className="space-y-1">
              <p>{t.botTokenPrivacyNote}</p>
              {onOpenBotDocs && (
                <button
                  type="button"
                  onClick={() => onOpenBotDocs()}
                  className="inline-block font-semibold text-[#5865F2] hover:underline dark:text-indigo-300"
                >
                  {t.botTokenDocsLink}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {hasSavedToken && !confirmingDelete ? (
              <button
                type="button"
                data-testid="bot-token-clear-button"
                disabled={clearing || saving}
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  setConfirmingDelete(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-500 hover:text-white disabled:opacity-50 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t.botTokenClearButton}
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="bot-token-cancel-button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
              >
                {hasSavedToken ? t.botTokenCloseButton : t.cancelButton}
              </button>
              {!hasSavedToken && (
                <button
                  type="submit"
                  data-testid="bot-token-save-button"
                  disabled={saving || !tokenInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#5865F2] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#4752C4] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {saving ? t.botTokenSavingButton : t.botTokenSaveButton}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
