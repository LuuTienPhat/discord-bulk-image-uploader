# Active Context

- **Current Phase:** Round 9 (`v1.2.0`) Complete — Silent One-Click Auto-Update, Maximized/Persisted Window, Live Post-Upload Power Action + Configurable Countdown, Dry-Run in Settings, English Error/Log Cleanup & Bilingual README.
- **Latest Changes (Round 9 — `v1.2.0`):**
  - **Silent Overwrite Auto-Update:** `oneClick: true` NSIS + `autoUpdater.quitAndInstall(true, true)` (no installer wizard during updates); hid `update-status-box` while `checking`; removed `"Desktop (Auto-Update)"` pill.
  - **Live Power Actions & Safety Settings:** `post-upload-action-select` remains editable while uploading (`set-post-upload-action` API); moved Dry-Run toggle into `SettingsDrawer` (keeping amber reminder banner only when ON); added `powerCountdownSeconds` setting (`min 10s`, `default 60s`, Reset button) with `commitNumericBlur` clamping typed values below `min` strictly to `min`.
  - **Server + Category Persistence & Reliable Save:** Persisted `lastGuildId` & `lastCategoryId` (Channel stays explicit), added `keepalive: true` on `PUT /api/settings` and `channelsRequestIdRef` guard.
  - **Maximized Responsive Window & Native English Title Fix:** Added `electron/window-state.cjs` (maximized default, DPI-scaled restore bounds, multi-monitor safe `window-state.json`); removed static `metadata.title` so Next.js 15 `<MetadataTree>` never overwrites English titles, plus `app:set-title` IPC & `locale`-aware Electron startup splash/title.
  - **Zero Hardcoded Vietnamese & Bilingual README:** Converted all backend errors/logs to clean English, localized all UI fallbacks & wait-countdown strips, and authored `README.md` (EN) + `README.vi.md` (VI) with `docs/images/` screenshots.
- **Verified Gates:**
  - `npm.cmd run typecheck` — 0 errors
  - `npm.cmd run lint` — 0 errors / 0 warnings
  - `npm.cmd test` — 16/16 suites, 87/87 Vitest tests passed
  - `npm.cmd run test:e2e` — Production build (`/` `30.9 kB`, `/docs` `1.83 kB`) + 8/8 Playwright E2E tests passed on Chrome
  - Chrome CDP visual audit — 0 console errors, 0 failed requests, 0 horizontal overflow
  - Electron `v1.2.0` packaging (`oneClick: true` `Setup.exe` + `.blockmap` + `latest.yml` + `portable.zip`) & real binary smoke test (VI & EN title check) verified
