"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Locale, MESSAGES } from "@/lib/client/i18n";

interface BackToTopButtonProps {
  locale: Locale;
  thresholdPx?: number;
}

const CIRCLE_RADIUS = 19;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

export function BackToTopButton({
  locale,
  thresholdPx = 300,
}: BackToTopButtonProps) {
  const t = MESSAGES[locale];
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [nearFooter, setNearFooter] = useState(false);

  useEffect(() => {
    const updateScroll = () => {
      const scrollTop =
        window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      setVisible(scrollTop > thresholdPx);
      const pct =
        docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      setProgress(pct);
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, [thresholdPx]);

  useEffect(() => {
    const footerEl = document.getElementById("app-footer");
    if (!footerEl || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setNearFooter(entry.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(footerEl);
    return () => observer.disconnect();
  }, []);

  const handleScrollTop = () => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? "auto" : "smooth",
    });

    // Shift focus gracefully to top landmark for keyboard / screen-reader users
    const headerEl = document.querySelector("header");
    if (headerEl instanceof HTMLElement) {
      headerEl.focus({ preventScroll: true });
    }
  };

  const dashOffset = CIRCLE_CIRCUMFERENCE * (1 - progress);

  return (
    <button
      type="button"
      data-testid="back-to-top-button"
      onClick={handleScrollTop}
      aria-label={t.backToTopAria}
      title={t.backToTopTitle}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={`fixed right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#5865F2] shadow-lg shadow-slate-900/15 ring-1 ring-slate-200 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#5865F2] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5865F2] dark:bg-[#1b1d24] dark:text-indigo-300 dark:shadow-black/50 dark:ring-[#2e3240] dark:hover:bg-[#5865F2] dark:hover:text-white sm:right-6 ${
        nearFooter ? "bottom-16" : "bottom-6"
      } ${
        visible
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      {/* Subtle circular scroll-progress ring */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
        viewBox="0 0 44 44"
      >
        <circle
          cx="22"
          cy="22"
          r={CIRCLE_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="opacity-15"
        />
        <circle
          cx="22"
          cy="22"
          r={CIRCLE_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeDasharray={CIRCLE_CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-100"
        />
      </svg>
      <ArrowUp aria-hidden="true" className="relative h-4 w-4" />
    </button>
  );
}
