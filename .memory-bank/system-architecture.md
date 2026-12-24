# System Architecture

- **Runtime:** Next.js 15 App Router (Node.js runtime), React 19, TypeScript 5.8, Tailwind CSS v4 (`@tailwindcss/postcss` + `@custom-variant dark`), bound strictly to `127.0.0.1:3000`.
- **Discord Client:** Native `fetch` + `FormData` + `Blob` calling Discord REST API v10 (`https://discord.com/api/v10`). Abstracted behind `DiscordTransport` with `DiscordRestClient` and `MockDiscordClient`.
- **Upload Engine:** Singleton `UploadManager` stored on `globalThis.__discordBulkUploadManager` to survive dev HMR. Streams state updates over SSE (`/api/upload/stream`).
- **Storage:**
  - Secrets: `.env.local` (`DISCORD_BOT_TOKEN`, `DEFAULT_CHANNEL_ID`, `DISCORD_MOCK_MODE`).
  - Settings & History: Atomic JSON files in `./data/settings.json` and `./data/history.json` (overridable via `APP_DATA_DIR`).
  - Run Logs: `./logs/upload_<folderName>_<timestamp>.log` (overridable via `APP_LOGS_DIR`).
- **Security:** Localhost-only binding (`127.0.0.1`), strict basename + resolved-root path traversal guards in `src/lib/server/path-security.ts`, token never serialized to client.
- **Testing:** Vitest (unit/integration on real temp dirs + injected fetch) + Playwright E2E (`tests/e2e/uploader.spec.ts` in mock mode) + Chrome DevTools visual audit.
