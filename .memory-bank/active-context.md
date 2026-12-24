# Active Context

- **Current Phase:** Desktop Packaging (Electron Windows Portable `.exe`) + GitHub Private Repo & Release CI/CD Complete & Verified.
- **Latest Changes (Electron + CI/CD):**
  - **Electron Portable `.exe`:** Wraps Next.js standalone (`output: "standalone"` via `NEXT_OUTPUT_STANDALONE=true`) using Electron's embedded Node.js (`ELECTRON_RUN_AS_NODE=1`) on a dynamic free `127.0.0.1` port, stores `data/` & `logs/` right beside the portable `.exe` (`PORTABLE_EXECUTABLE_DIR`, falling back to `%APPDATA%`), opens `/docs` in a clean secondary window, and cleanly terminates child processes on quit. `electron/after-pack.cjs` bundles pruned `standalone/node_modules` cleanly and aborts if `.env.local` is ever detected.
  - **In-App Bot Token Config:** `src/lib/server/token-store.ts`, `src/app/api/discord/token/route.ts`, and `src/components/BotTokenModal.tsx` let portable `.exe` users configure/verify/clear their Discord Bot Token directly in the UI without manually editing `.env.local` (never returns the token string to the browser).
  - **GitHub Actions CI/CD:** `.github/workflows/ci.yml` (push/PR gates) and `.github/workflows/release.yml` (triggers on GitHub Release `published` or `workflow_dispatch`, runs typecheck/lint/unit tests, builds `Discord-Bulk-Image-Uploader-v<ver>-win-x64-portable.exe`, runs automated EXE smoke test, generates `SHA256SUMS.txt`, and attaches both to the GitHub Release).
- **Verified Gates:**
  - `npm.cmd run typecheck` — 0 errors
  - `npm.cmd run lint` — 0 errors / 0 warnings
  - `npm.cmd test` — 13/13 suites, 73/73 Vitest tests passed
  - `npm.cmd run test:e2e` — Production build (`/` `24.7 kB`, `/docs` `13.3 kB`) + 8/8 Playwright E2E tests passed on Chrome
  - Real Portable `.exe` smoke test (`116.16 MB`) — `exit code 0`, HTTP 200 on `/`, `/docs`, `/api/upload/status`, `/api/discord/token`, portable `data/` & `logs/` created cleanly
