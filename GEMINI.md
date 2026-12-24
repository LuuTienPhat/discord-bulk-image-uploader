# GEMINI.md — Project Agent Guidelines

## 1. Project Overview & Pinned Stack
- **App:** Discord Bulk Image Uploader (Local Folder Mode Web Dashboard)
- **Stack:** Next.js 15 (App Router, Node.js runtime), React 19, TypeScript 5.8 (strict), Tailwind CSS v4 (`@tailwindcss/postcss` + `@custom-variant dark`), Vitest 3, Playwright.
- **Discord Integration:** Direct **Discord REST API v10** using Node 24 native `fetch` + `FormData` + `Blob` (NO `discord.js` Gateway WebSocket to avoid HMR connection leaks).
- **Windows Shell Note:** Run npm scripts via `npm.cmd` in PowerShell (e.g., `npm.cmd test`, `npm.cmd run typecheck`).

## 2. Commands (Deterministic Verification Gates)
- Dev server (localhost only): `npm.cmd run dev` (`http://127.0.0.1:3000`)
- Typecheck: `npm.cmd run typecheck`
- Lint: `npm.cmd run lint`
- Unit & Integration Tests: `npm.cmd test`
- Production Build: `npm.cmd run build`
- E2E Tests (Mock mode): `npm.cmd run test:e2e`

## 3. Memory Bank & Token Efficiency Protocol
- Before starting any task, read ONLY `.memory-bank/active-context.md`, `.memory-bank/system-architecture.md`, and the single target task in `tasks.md`.
- Do NOT read entire directories or large unrelated files; locate exact files/symbols first.
- Keep chat sessions scoped to 1–2 micro-tasks, then update `.memory-bank/active-context.md` and append a timestamped line to `.memory-bank/progress.md`.

## 4. Anti-Hallucination Rules
- Never assume a file, route, env var, or library API exists without verifying in the codebase or fetching current docs (use Context7 for Next.js / Tailwind v4 / Vitest / Playwright).
- Never modify `.memory-bank/system-architecture.md` with unverified assumptions; update it only after code changes pass all checks.
- If stuck after 2 repair attempts or if requirements conflict with `spec.md`, STOP and ask the user.

## 5. Boundaries (Always / Ask First / Never)
- **Always:**
  - Keep server bound strictly to `127.0.0.1`.
  - Validate every local path via `src/lib/server/path-security.ts` before disk I/O.
  - Follow **Red-Green-Refactor TDD**: write failing tests first (`RED`), verify they fail for the expected reason, implement minimal source code (`GREEN`), then refactor.
  - Run `typecheck`, `lint`, and `test` before declaring any task done.
- **Ask First:**
  - Adding new npm dependencies.
  - Changing `./data/settings.json` or `./data/history.json` schemas in breaking ways.
  - Changing Discord API payload format or default rate-limit safety thresholds.
- **Never:**
  - Hardcode or log `DISCORD_BOT_TOKEN`, or expose it to any client component/API response.
  - Delete tests, add `.skip()`, loosen assertions, or hardcode return values to make tests pass (anti-reward-hacking).
  - Mutate/move user images in Dry-Run mode when real-folder protection is active.
