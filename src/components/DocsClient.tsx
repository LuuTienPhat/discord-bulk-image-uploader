"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ImageUp,
  Languages,
  Moon,
  Sun,
} from "lucide-react";
import {
  LANGUAGE_STORAGE_KEY,
  Locale,
  MESSAGES,
  normalizeLocale,
} from "@/lib/client/i18n";
import { DOCS_CONTENT } from "@/lib/client/docs-content";
import { DocsContentView } from "@/components/DocsContentView";
import { AppFooter } from "@/components/AppFooter";
import { BackToTopButton } from "@/components/BackToTopButton";

export function DocsClient() {
  const [locale, setLocale] = useState<Locale>("vi");
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const t = MESSAGES[locale];
  const docs = DOCS_CONTENT[locale];

  useEffect(() => {
    let active = true;
    try {
      const savedLocale = normalizeLocale(
        localStorage.getItem(LANGUAGE_STORAGE_KEY),
      );
      setLocale(savedLocale);
      document.documentElement.lang = savedLocale;
    } catch {
      // ignore storage errors
    }
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");

    // Also hydrate persisted locale & theme from settings.json (%APPDATA%)
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { settings?: { locale?: Locale; theme?: "dark" | "light" } } | null) => {
        if (!active || !json?.settings) return;
        const nextLocale = normalizeLocale(json.settings.locale);
        setLocale(nextLocale);
        document.documentElement.lang = nextLocale;
        const nextTheme = json.settings.theme === "light" ? "light" : "dark";
        setTheme(nextTheme);
        document.documentElement.classList.toggle("dark", nextTheme === "dark");
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.title = t.docsPageTitle;
    window.desktopApp?.setTitle?.(t.docsPageTitle);
  }, [t.docsPageTitle]);

  const handleToggleLocale = () => {
    const next: Locale = locale === "vi" ? "en" : "vi";
    setLocale(next);
    document.documentElement.lang = next;
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    void fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: next }),
    }).catch(() => undefined);
  };

  const handleToggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    try {
      localStorage.setItem("discord-uploader-theme", next);
    } catch {
      // ignore storage errors
    }
    void fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: next }),
    }).catch(() => undefined);
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Sticky Docs Header */}
      <header
        tabIndex={-1}
        className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 outline-none backdrop-blur-md dark:border-[#2a2d3a] dark:bg-[#16181f]/90"
      >
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5865F2] text-white shadow-md shadow-[#5865F2]/25">
              <ImageUp className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                  Discord Bulk Image Uploader
                </h1>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#5865F2]/15 px-2 py-0.5 text-[11px] font-bold text-[#5865F2] dark:text-indigo-300">
                  <BookOpen className="h-3 w-3" />
                  {docs.pageBadge}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {docs.pageTitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/"
              data-testid="back-to-dashboard-link"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:border-[#5865F2]/50 hover:bg-[#5865F2]/10 hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:text-indigo-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.backToDashboard}
            </Link>

            <button
              type="button"
              data-testid="docs-language-toggle"
              onClick={handleToggleLocale}
              aria-label={t.languageToggleAria}
              title={t.languageToggleTitle}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:bg-[#2e3240]"
            >
              <Languages className="h-3.5 w-3.5 text-[#5865F2]" />
              <span
                className={
                  locale === "vi"
                    ? "text-[#5865F2] dark:text-indigo-300"
                    : "opacity-55"
                }
              >
                VI
              </span>
              <span className="opacity-35">/</span>
              <span
                className={
                  locale === "en"
                    ? "text-[#5865F2] dark:text-indigo-300"
                    : "opacity-55"
                }
              >
                EN
              </span>
            </button>

            <button
              type="button"
              data-testid="docs-theme-toggle"
              onClick={handleToggleTheme}
              aria-label={t.themeToggleAria}
              title={theme === "dark" ? t.themeToLight : t.themeToDark}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 transition hover:bg-slate-200 dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200 dark:hover:bg-[#2e3240]"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-7 lg:px-6">
        <DocsContentView locale={locale} mode="page" />
      </main>

      <AppFooter locale={locale} />
      <BackToTopButton locale={locale} />
    </div>
  );
}
