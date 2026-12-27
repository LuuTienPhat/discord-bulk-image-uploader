import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  description:
    "Bulk upload local folder images to Discord channels safely with real-time progress, rate-limit handling, and resume support.",
};

const APP_INIT_SCRIPT = `
(function () {
  try {
    var savedTheme = localStorage.getItem('discord-uploader-theme');
    var theme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark';
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    var savedLang = (localStorage.getItem('discord-uploader-lang') || '').trim().toLowerCase();
    var lang = savedLang === 'en' ? 'en' : 'vi';
    document.documentElement.lang = lang;
    var isDocs = window.location && window.location.pathname && window.location.pathname.indexOf('/docs') === 0;
    document.title = isDocs
      ? (lang === 'en' ? 'Documentation - Discord Bulk Image Uploader' : 'Hướng dẫn sử dụng - Discord Bulk Image Uploader')
      : (lang === 'en' ? 'Discord Bulk Image Uploader - Dashboard' : 'Discord Bulk Image Uploader - Bảng điều khiển');
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APP_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#f4f5f8] text-slate-900 transition-colors duration-200 dark:bg-[#111216] dark:text-slate-100"
      >
        {children}
      </body>
    </html>
  );
}
