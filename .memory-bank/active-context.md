# Active Context

- **Current Phase:** Round 8 (`v1.1.0`) Complete — Full `%APPDATA%` Settings Persistence, Collapsible Batch Settings, Saved-Only Bot Token UX, Docs Highlight & Back-to-Top, Dynamic VI/EN Title.
- **Latest Changes (Round 8 — `v1.1.0`):**
  - **Full Persistence Across Electron Restarts:** Persisted `locale`, `theme`, `galleryPageSize`, `galleryDensity`, `previewCollapsed`, `batchParamsExpanded`, `historyPageSize`, `logAutoScroll`, and all Section 3 numeric/checkbox configs into `%APPDATA%\Discord Bulk Image Uploader\data\settings.json` via serialized `PUT /api/settings`, plus preferred fixed port `47832` in `electron/main.cjs`.
  - **Collapsible Batch Settings & 100 MB Batch Limit:** Wrapped Section 3's 6 numeric inputs in a collapsible dropdown (default closed, persisted) with a `Reset defaults` button and bumped default `maxBatchPayloadMb` to `100 MB`.
  - **Saved-Only Bot Token UX:** Completely removed `.env.local` / `DISCORD_BOT_TOKEN` fallback; `BotTokenModal` hides input & Save button when a token is saved, prompts inline confirmation before deleting, and returns to `SettingsDrawer` when opened from Settings.
  - **Header, Docs & Settings Polish:** Removed `"Localhost Only"` badge, removed `"Local"` from app title with dynamic VI/EN `document.title`, removed duplicate bottom per-page selector in Gallery, added `BackToTopButton` + search highlight (`text-highlight.ts`) + item-level filtering in Docs Side Panel, and simplified Settings update mode copy (`Tự động tải dưới nền`).
- **Verified Gates:**
  - `npm.cmd run typecheck` — 0 errors
  - `npm.cmd run lint` — 0 errors / 0 warnings
  - `npm.cmd test` — 15/15 suites, 81/81 Vitest tests passed
  - `npm.cmd run test:e2e` — Production build (`/` `30.2 kB`, `/docs` `1.78 kB`) + 8/8 Playwright E2E tests passed on Chrome
  - Chrome CDP visual audit — 0 console errors, 0 failed requests, 0 horizontal overflow
  - Electron `v1.1.0` packaging (`Setup.exe` + `.blockmap` + `latest.yml` + `portable.zip`) & real binary smoke test verified
