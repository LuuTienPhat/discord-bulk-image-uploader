"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Lightbulb,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { Locale } from "@/lib/client/i18n";
import { DOCS_CONTENT } from "@/lib/client/docs-content";

function CopyCodeBlock({
  label,
  code,
  copyLabel,
  copiedLabel,
}: {
  label: string;
  code: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-[#2e3240] dark:bg-[#0d0e12]">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-[11px] text-slate-400">
        <span className="font-mono font-semibold text-slate-300">{label}</span>
        <button
          type="button"
          data-testid={`docs-copy-${label.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase()}`}
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-slate-200 transition hover:bg-white/15"
        >
          {copied ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
          {copied ? copiedLabel : copyLabel}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

interface DocsContentViewProps {
  locale: Locale;
  mode: "page" | "drawer";
  initialSection?: string | null;
}

export function DocsContentView({
  locale,
  mode,
  initialSection,
}: DocsContentViewProps) {
  const docs = DOCS_CONTENT[locale];
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSection, setActiveSection] = useState(
    initialSection || "quick-start",
  );

  const idPrefix = mode === "drawer" ? "drawer-" : "";
  const sectionId = (id: string) => `${idPrefix}${id}`;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const sectionMatches = useMemo(() => {
    if (!normalizedQuery) {
      return {
        "quick-start": true,
        "bot-setup": true,
        features: true,
        reference: true,
        troubleshooting: true,
      };
    }

    const matchText = (value: unknown) =>
      JSON.stringify(value).toLowerCase().includes(normalizedQuery);

    return {
      "quick-start": matchText(docs.quickStart),
      "bot-setup": matchText(docs.botSetup),
      features: matchText(docs.features),
      reference: matchText(docs.reference),
      troubleshooting: matchText(docs.troubleshooting),
    };
  }, [docs, normalizedQuery]);

  const visibleSections = docs.sections.filter(
    (sec) => sectionMatches[sec.id as keyof typeof sectionMatches],
  );

  useEffect(() => {
    if (!initialSection) return;
    setActiveSection(initialSection);
    const el = document.getElementById(`${idPrefix}${initialSection}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [initialSection, idPrefix]);

  // Sticky TOC active section tracker (full-page mode)
  useEffect(() => {
    if (mode !== "page" || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: "-90px 0px -60% 0px", threshold: 0.05 },
    );

    for (const sec of docs.sections) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [docs.sections, mode, normalizedQuery]);

  const jumpToSection = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(sectionId(id));
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro + Quick Filter + Jump Pills */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-1.5">
            <h2
              className={`font-extrabold tracking-tight text-slate-900 dark:text-white ${
                mode === "drawer" ? "text-xl" : "text-2xl sm:text-3xl"
              }`}
            >
              {docs.pageTitle}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
              {docs.pageSubtitle}
            </p>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              data-testid="docs-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={docs.searchPlaceholder}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-9 text-xs text-slate-900 outline-none transition focus:border-[#5865F2] dark:border-[#2e3240] dark:bg-[#111216] dark:text-slate-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label={docs.clearSearchLabel}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Jump Pills (always shown in Drawer; shown on mobile/tablet in Page mode) */}
        <div
          data-testid="docs-jump-pills"
          className={`mt-4 flex flex-wrap gap-1.5 ${
            mode === "page" ? "lg:hidden" : ""
          }`}
        >
          {visibleSections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => jumpToSection(sec.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                activeSection === sec.id
                  ? "border-[#5865F2] bg-[#5865F2]/15 text-[#5865F2] dark:text-indigo-300"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-[#5865F2] hover:text-[#5865F2] dark:border-[#2e3240] dark:bg-[#232630] dark:text-slate-200"
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className={
          mode === "page"
            ? "grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_270px]"
            : "space-y-6"
        }
      >
        {/* Main Documentation Prose */}
        <div className="min-w-0 space-y-6">
          {visibleSections.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-[#2e3240] dark:bg-[#1b1d24]">
              <Search className="h-8 w-8 text-slate-400" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {docs.noSearchResults}
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="rounded-lg bg-[#5865F2] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#4752C4]"
              >
                {docs.clearSearchLabel}
              </button>
            </div>
          )}

          {/* Section 1: Quick Start */}
          {sectionMatches["quick-start"] && (
            <section
              id={sectionId("quick-start")}
              data-docs-section="quick-start"
              className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-[#5865F2]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  {docs.quickStart.heading}
                </h3>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                {docs.quickStart.intro}
              </p>

              <div className="space-y-3.5">
                {docs.quickStart.steps.map((step) => (
                  <div
                    key={step.number}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-[#2a2d3a] dark:bg-[#14161c]"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#5865F2] font-mono text-xs font-extrabold text-white">
                        {step.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {step.title}
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {step.description}
                        </p>
                        {step.code && step.codeLabel && (
                          <CopyCodeBlock
                            label={step.codeLabel}
                            code={step.code}
                            copyLabel={docs.copyLabel}
                            copiedLabel={docs.copiedLabel}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-200">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <div>
                  <p className="font-bold">{docs.quickStart.tipTitle}</p>
                  <p className="mt-1 leading-relaxed opacity-90">
                    {docs.quickStart.tipBody}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Section 2: Discord Bot Setup & Permissions */}
          {sectionMatches["bot-setup"] && (
            <section
              id={sectionId("bot-setup")}
              data-docs-section="bot-setup"
              className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#5865F2]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  {docs.botSetup.heading}
                </h3>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                {docs.botSetup.intro}
              </p>

              <ol className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {docs.botSetup.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 font-mono text-[10px] font-bold text-slate-700 dark:bg-[#232630] dark:text-slate-200">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-[#2a2d3a] dark:bg-[#14161c]">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                    {docs.botSetup.permissionsHeading}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {docs.botSetup.permissions.map((perm, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{perm}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-[#2a2d3a] dark:bg-[#14161c]">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                    {docs.botSetup.channelIdHeading}
                  </h4>
                  <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {docs.botSetup.channelIdSteps.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono font-bold text-[#5865F2] dark:text-indigo-300">
                          {idx + 1}.
                        </span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <div>
                  <p className="font-bold">
                    {docs.botSetup.securityWarningTitle}
                  </p>
                  <p className="mt-1 leading-relaxed opacity-90">
                    {docs.botSetup.securityWarningBody}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Section 3: Feature Walkthroughs */}
          {sectionMatches.features && (
            <section
              id={sectionId("features")}
              data-docs-section="features"
              className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <BookOpen className="h-5 w-5 text-[#5865F2]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  {docs.features.heading}
                </h3>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                {docs.features.intro}
              </p>

              <div className="space-y-3.5">
                {docs.features.items.map((feat, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-[#2a2d3a] dark:bg-[#14161c]"
                  >
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {feat.title}
                    </h4>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {feat.summary}
                    </p>
                    <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {feat.bullets.map((bullet, bIdx) => (
                        <li key={bIdx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5865F2]" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Section 4: Configuration Reference */}
          {sectionMatches.reference && (
            <section
              id={sectionId("reference")}
              data-docs-section="reference"
              className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <Sliders className="h-5 w-5 text-[#5865F2]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  {docs.reference.heading}
                </h3>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                {docs.reference.intro}
              </p>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#2a2d3a]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-[11px] uppercase tracking-wide text-slate-600 dark:bg-[#232630] dark:text-slate-300">
                    <tr>
                      <th className="px-3.5 py-2.5 font-bold">
                        {docs.reference.columns.param}
                      </th>
                      <th className="px-3.5 py-2.5 font-bold">
                        {docs.reference.columns.defaultVal}
                      </th>
                      <th className="px-3.5 py-2.5 font-bold">
                        {docs.reference.columns.range}
                      </th>
                      <th className="px-3.5 py-2.5 font-bold">
                        {docs.reference.columns.advice}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white dark:divide-[#2a2d3a] dark:bg-[#14161c]">
                    {docs.reference.rows.map((row) => (
                      <tr key={row.name}>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                          {row.name}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono font-bold text-[#5865F2] dark:text-indigo-300">
                          {row.defaultValue}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-slate-600 dark:text-slate-300">
                          {row.range}
                        </td>
                        <td className="px-3.5 py-2.5 leading-relaxed text-slate-600 dark:text-slate-300">
                          {row.recommendation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Section 5: Troubleshooting & FAQ */}
          {sectionMatches.troubleshooting && (
            <section
              id={sectionId("troubleshooting")}
              data-docs-section="troubleshooting"
              className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]"
            >
              <div className="mb-3.5 flex items-center gap-2.5">
                <Wrench className="h-5 w-5 text-[#5865F2]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                  {docs.troubleshooting.heading}
                </h3>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                {docs.troubleshooting.intro}
              </p>

              <div className="space-y-3">
                {docs.troubleshooting.items.map((item) => (
                  <div
                    key={item.code}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-[#2a2d3a] dark:bg-[#14161c]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-600 dark:text-rose-300">
                        {item.code}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h4>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      <strong className="text-slate-800 dark:text-slate-200">
                        {docs.troubleshooting.causeLabel}
                      </strong>{" "}
                      {item.cause}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
                      <strong>{docs.troubleshooting.fixLabel}</strong>{" "}
                      {item.fix}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Sticky Table of Contents (Full-Page Mode only) */}
        {mode === "page" && (
          <aside className="hidden lg:block">
            <nav
              aria-label={docs.tocHeading}
              data-testid="docs-toc"
              className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#2a2d3a] dark:bg-[#1b1d24]"
            >
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {docs.tocHeading}
              </p>
              <ul className="space-y-1 border-l border-slate-200 dark:border-[#2e3240]">
                {docs.sections.map((sec) => {
                  const isActive = activeSection === sec.id;
                  const isVisible =
                    sectionMatches[sec.id as keyof typeof sectionMatches];
                  return (
                    <li key={sec.id}>
                      <a
                        href={`#${sec.id}`}
                        className={`-ml-px flex items-center justify-between gap-2 border-l-2 py-1.5 pl-3 pr-2 text-xs transition ${
                          !isVisible
                            ? "pointer-events-none border-transparent text-slate-400 opacity-40"
                            : isActive
                              ? "border-[#5865F2] font-bold text-[#5865F2] dark:text-indigo-300"
                              : "border-transparent text-slate-600 hover:border-slate-400 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                        }`}
                      >
                        <span className="truncate">{sec.label}</span>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-slate-500 dark:bg-[#232630] dark:text-slate-400">
                          {sec.badge}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>
        )}
      </div>
    </div>
  );
}
