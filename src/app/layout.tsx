import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Discord Bulk Image Uploader — Bảng Điều Khiển Local",
  description:
    "Ứng dụng web nội bộ giúp tải hàng nghìn ảnh từ máy tính lên kênh Discord trực quan, an toàn và tiết kiệm thời gian.",
};

const THEME_INIT_SCRIPT = `
(function () {
  try {
    var saved = localStorage.getItem('discord-uploader-theme');
    var theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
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
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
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
