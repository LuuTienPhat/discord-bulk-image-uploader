"use client";

import { Locale, MESSAGES } from "@/lib/client/i18n";

interface AppFooterProps {
  locale: Locale;
}

export function AppFooter({ locale }: AppFooterProps) {
  const t = MESSAGES[locale];

  return (
    <footer
      id="app-footer"
      data-testid="app-footer"
      className="mt-8 border-t border-slate-200/80 bg-white/80 py-4 text-center text-xs text-slate-500 backdrop-blur-sm dark:border-[#2a2d3a] dark:bg-[#16181f]/80 dark:text-slate-400"
    >
      <div className="mx-auto max-w-[1600px] px-4 lg:px-6">
        <p className="font-medium tracking-wide">{t.footerCopyright}</p>
      </div>
    </footer>
  );
}
