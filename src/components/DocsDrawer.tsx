"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { BookOpen, ExternalLink, X } from "lucide-react";
import { Locale, MESSAGES } from "@/lib/client/i18n";
import { DOCS_CONTENT } from "@/lib/client/docs-content";
import { DocsContentView } from "@/components/DocsContentView";
import { BackToTopButton } from "@/components/BackToTopButton";

interface DocsDrawerProps {
  locale: Locale;
  open: boolean;
  initialSection?: string | null;
  onClose: () => void;
}

export function DocsDrawer({
  locale,
  open,
  initialSection,
  onClose,
}: DocsDrawerProps) {
  const t = MESSAGES[locale];
  const docs = DOCS_CONTENT[locale];
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      data-testid="docs-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={docs.pageTitle}
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm transition-opacity"
      onClick={onClose}
    >
      <aside
        data-testid="docs-drawer"
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-full w-full max-w-4xl flex-col border-l border-slate-200 bg-[#f4f5f8] shadow-2xl dark:border-[#2e3240] dark:bg-[#111216]"
      >
        {/* Sticky Drawer Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5 dark:border-[#2a2d3a] dark:bg-[#16181f]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5865F2]/15 text-[#5865F2] dark:text-indigo-300">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {docs.pageTitle}
              </h2>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                Discord Bulk Image Uploader · {docs.pageBadge}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/docs"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="docs-drawer-fullpage-link"
              className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-300 sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t.docsOpenFullPage}
            </Link>
            <button
              type="button"
              data-testid="docs-drawer-close"
              onClick={onClose}
              aria-label={t.docsDrawerCloseAria}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Documentation Content */}
        <div
          ref={scrollContainerRef}
          data-testid="docs-drawer-scroll"
          className="flex-1 overflow-y-auto p-5"
        >
          <DocsContentView
            locale={locale}
            mode="drawer"
            initialSection={initialSection}
          />
        </div>

        {/* Back-to-Top button scoped to the Docs Drawer scroll container */}
        <BackToTopButton
          locale={locale}
          thresholdPx={220}
          scrollContainerRef={scrollContainerRef}
          testId="docs-drawer-back-to-top"
        />
      </aside>
    </div>
  );
}
