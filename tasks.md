# Atomic Micro-Tasks (`tasks.md`)

- [x] **Task 1 — Scaffold & Gemini SDD Docs:** Khởi tạo cấu trúc Next.js 15, TypeScript, Tailwind v4, Vitest, Playwright và bộ file `GEMINI.md`, `spec.md`, `.memory-bank/`.
- [x] **Task 2 — Dependencies:** Cài đặt các package npm và cấu hình trình duyệt Chrome cho Playwright; xác minh `npm.cmd run typecheck`.
- [x] **Task 3 — Core Types, Path Security & JsonStore (TDD):** Viết test fail trước (`path-security.test.ts`, `json-store.test.ts`), triển khai `types.ts`, `path-security.ts`, `json-store.ts`, `log-writer.ts` đạt pass 100%.
- [x] **Task 4 — Folder Scanner & Smart Batcher (TDD):** Viết test fail trước (`folder-scanner.test.ts`, `batcher.test.ts`) trên thư mục tạm, triển khai quét 8.000+ ảnh có phân trang, phát hiện `oversized` và chia batch theo số file + tổng MB.
- [x] **Task 5 — Discord REST v10 Transport & Mock (TDD):** Viết test fail trước (`discord-transport.test.ts`), triển khai `DiscordRestClient` (multipart `files[n]` + `payload_json`, `429 retry_after`, `X-RateLimit-Remaining`, `401/403/404/413/40005`, timeout/abort) và `MockDiscordClient`.
- [x] **Task 6 — UploadManager State Machine (TDD):** Viết test fail trước (`upload-manager.test.ts`), triển khai singleton engine (Start/Pause/Resume/Stop/Retry Failed, move to `uploaded/` chống trùng tên, Dry-Run protection, SSE event emitter, ETA/speed, log & history persistence).
- [x] **Task 7 — Next.js App Router API Routes:** Triển khai toàn bộ 15 endpoints `/api/discord/*`, `/api/folders/*`, `/api/upload/*` (bao gồm SSE stream), `/api/settings`, `/api/history/*`.
- [x] **Task 8 — Vietnamese Discord-styled Dashboard UI:** Xây dựng `globals.css` (Tailwind v4 Dark/Light), `layout.tsx`, `icon.svg`, `page.tsx` và các component Dashboard hoàn chỉnh kèm đồng bộ realtime trạng thái Gallery.
- [x] **Task 9 — Static Gates, Playwright E2E & Chrome CDP Visual Verification:** Pass 100% `typecheck`, `lint`, `vitest` (28/28), `next build`, `playwright E2E` (3/3) và kiểm tra trực quan Chrome CDP (0 console errors, 0 failed network requests).
