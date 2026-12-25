# Active Context

- **Current Phase:** Round 7 Complete — Side Panel Docs & Settings, Auto-Update (`electron-updater`), Dual NSIS + Portable ZIP Release & Public GitHub Repo Verified.
- **Latest Changes (Round 7):**
  - **Neutral Folder Placeholder/Hover:** Replaced `C:\Users\Phat\Desktop\7-2` with neutral `"Nhập đường dẫn thư mục ảnh..."` / `"Enter image folder path..."` as placeholder & `title` hover tooltip.
  - **Docs & Settings Side Panels (Blurred Backdrop):** Clicking `Tài liệu / Docs` opens `DocsDrawer` (sharing `DocsContentView` with `/docs`); clicking Header gear `⚙️` opens `SettingsDrawer` (App Updates 2 modes: `ask` vs `auto`, `autoCheckUpdates`, manual check, Bot Token shortcut, Language/Theme, `%APPDATA%` path & open button) + `UpdateBanner`.
  - **Optimized Electron + `%APPDATA%` + Auto-Update:** `after-pack.cjs` trims 53 unused locales (47.5 MB) and `@img`/`sharp`/`typescript`/maps (28.1 MB) = **75.51 MB unpacked saved**; `main.cjs` stores `data/` & `logs/` strictly in `%APPDATA%` and integrates `electron-updater` over IPC (with safe upload-active restart guard and Web/Portable GitHub Releases fallback via `/api/app/updates`); `scripts/pack-win.mjs` outputs **NSIS `Setup.exe` + `.blockmap` + `latest.yml`** alongside fast **`Portable .zip`**.
- **Verified Gates:**
  - `npm.cmd run typecheck` — 0 errors
  - `npm.cmd run lint` — 0 errors / 0 warnings
  - `npm.cmd test` — 14/14 suites, 77/77 Vitest tests passed
  - `npm.cmd run test:e2e` — Production build (`/` `28.8 kB`, `/docs` `1.55 kB`) + 8/8 Playwright E2E tests passed on Chrome
  - Electron smoke test — `exit code 0`, `updaterLoaded: true`, `localesCount: 2`, `exeDirHasDataClutter: false`, HTTP 200 on all 6 endpoints
  - Chrome CDP visual audit — 0 console errors, 0 failed requests, 0 horizontal overflow, Docs & Settings drawers visually verified
