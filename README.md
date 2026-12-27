<div align="center">
  <img src="./src/app/icon.svg" width="84" height="84" alt="Discord Bulk Image Uploader Logo" />
  <h1>Discord Bulk Image Uploader</h1>
  <p><strong>A fast, local-first Windows desktop application for bulk-uploading thousands of images to Discord channels safely — with real-time progress, automatic rate-limit handling, and zero-config setup.</strong></p>

  <p>
    <a href="https://github.com/LuuTienPhat/discord-bulk-image-uploader/releases/latest">
      <img src="https://img.shields.io/github/v/release/LuuTienPhat/discord-bulk-image-uploader?color=5865F2&style=flat-square&label=Release" alt="Latest Release" />
    </a>
    <a href="https://github.com/LuuTienPhat/discord-bulk-image-uploader/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/LuuTienPhat/discord-bulk-image-uploader/ci.yml?style=flat-square&label=CI" alt="CI Status" />
    </a>
    <a href="https://github.com/LuuTienPhat/discord-bulk-image-uploader/actions/workflows/release.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/LuuTienPhat/discord-bulk-image-uploader/release.yml?style=flat-square&label=Windows%20Build" alt="Release Build" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Windows%20x64-0078D6?style=flat-square&logo=windows" alt="Windows x64" />
    <img src="https://img.shields.io/badge/Stack-Electron%20%7C%20Next.js%2015%20%7C%20TypeScript-111827?style=flat-square" alt="Tech Stack" />
  </p>

  <p>
    <a href="#-download--installation"><strong>Download</strong></a> ·
    <a href="#-features">Features</a> ·
    <a href="#-quick-start-3-steps">Quick Start</a> ·
    <a href="#%EF%B8%8F-configuration-reference">Configuration</a> ·
    <a href="#-development">Development</a>
  </p>

  <p>
    <strong>English</strong> | <a href="./README.vi.md">Tiếng Việt</a>
  </p>
</div>

<br />

<p align="center">
  <img src="./docs/images/dashboard-dark-en.png" alt="Discord Bulk Image Uploader Dashboard (Dark Mode)" width="100%" />
</p>

---

## ✨ Features

- **Built for 8,000+ Image Libraries:** Fast natural-sorted folder scanning (`img2` before `img10`), visual Windows drive browser, per-item & clear-all recent folders, automatic oversized image detection, and live thumbnail previews.
- **Flexible Image Gallery:** Grid-aligned `12 / 24 / 36 / 48` images per page (default `24`), `Compact / Standard / Large` card density, 3-part pagination (horizontal window, vertical all-pages combobox, debounced page jump), status filters, filename search, and full-resolution Lightbox.
- **Resilient Discord REST API v10 Engine:** Automatic `HTTP 429 Retry-After` and proactive `X-RateLimit-Remaining` cooldowns, Pause / Resume / Stop controls, one-click **Retry failed batches**, optional auto-move to `uploaded/` for duplicate-free resume, and a collapsible Live Batch Preview.
- **Safe 3-Level Target Channel Picker:** Filter by `Server (Guild) → Category → Channel / Active Thread` with Refresh. Remembers your last Server & Category while keeping Channel selection explicit to prevent accidental uploads; includes an isolated Manual Channel ID tab with pre-upload verification.
- **Unattended Power Actions (Editable Mid-Upload):** Schedule Windows `Sleep`, `Hibernate`, or `Shut down PC` after upload completion — changeable **even while an upload is actively running**, backed by a configurable safety countdown in Settings (default `60s`, min `10s`) with an instant **Cancel** button.
- **Slide-Over Docs & Settings Drawers:** Blurred-backdrop Documentation panel with instant search highlighting, item filtering, and Back-to-Top; Settings panel with silent one-click Auto-Update (`Ask` or `Background download`), **Dry-Run** simulation toggle, in-app Bot Token management (with delete confirmation), VI/EN language switcher, Dark/Light theme, and `%APPDATA%` storage shortcut.
- **Native Windows Desktop Experience:** Opens maximized & DPI-scaled to your display, remembers window bounds & multi-monitor position, persists every user preference cleanly in `%APPDATA%` (zero clutter next to the executable), and dynamically translates the window title between English and Vietnamese.

<table>
  <tr>
    <td width="50%">
      <img src="./docs/images/settings-drawer.png" alt="Settings Side Panel" />
      <p align="center"><em>Settings Side Panel — Auto-Update, Dry-Run, Safety Countdown & Bot Token</em></p>
    </td>
    <td width="50%">
      <img src="./docs/images/docs-search-highlight.png" alt="Docs Side Panel with Search Highlight" />
      <p align="center"><em>Built-in Docs Drawer — Live Search Highlighting & Back-to-Top</em></p>
    </td>
  </tr>
</table>

---

## 📦 Download & Installation

Download the latest release from **[GitHub Releases](https://github.com/LuuTienPhat/discord-bulk-image-uploader/releases/latest)** (Windows x64). Both packages start in ~1.5–2.5 seconds and store all settings, Bot Token, and logs cleanly inside `%APPDATA%\Discord Bulk Image Uploader\`.

| Package | File Name | Best For | Auto-Update |
| :--- | :--- | :--- | :--- |
| **Installer (Recommended)** | `Discord-Bulk-Image-Uploader-vX.Y.Z-win-x64-Setup.exe` | One-click install, Desktop & Start Menu shortcuts | ✅ Silent overwrite in-app |
| **Portable ZIP** | `Discord-Bulk-Image-Uploader-vX.Y.Z-win-x64-portable.zip` | Zero installation — extract once and run `.exe` | Manual download notice |

> [!NOTE]
> **Windows SmartScreen Notice:** Because this open-source build is not commercially code-signed, Windows Defender SmartScreen may display *"Windows protected your PC"* on first launch. Click **More info → Run anyway** (you can also verify file integrity against `SHA256SUMS.txt` attached to every release).

---

## 🚀 Quick Start (3 Steps)

### 1. Create a Discord Bot & Invite It to Your Server
1. Open the [Discord Developer Portal](https://discord.com/developers/applications) → **New Application** → **Bot** → click **Reset Token** and copy your Bot Token.
2. Go to **OAuth2 → URL Generator**, select the `bot` scope, and grant these 5 minimal permissions:
   - `View Channels`
   - `Send Messages`
   - `Attach Files`
   - `Send Messages in Threads`
   - `Read Message History`
3. Open the generated invite link and add the bot to your Discord server.

### 2. Save Your Bot Token Inside the App
- Launch **Discord Bulk Image Uploader**.
- Click the **Key icon (🔑)** in the top bar (or open **Settings ⚙️ → Configure / Change Token**).
- Paste your Bot Token and click **Verify & Save Token**. It is verified directly against Discord API and saved locally inside `%APPDATA%\Discord Bulk Image Uploader\data\bot-token.local`.

### 3. Scan, Test with Dry-Run, and Upload
1. Pick your local image folder in **1. Source Image Folder** (`Browse...` or paste path → **Scan**).
2. Choose your **Server → Category → Channel / Thread** in **2. Target Discord Channel** (or paste a Channel ID in the **Channel ID** tab and click **Verify**).
3. *(Optional)* Open **Settings (⚙️)** and toggle **Dry-Run Mode** to simulate batches safely without posting to Discord or moving files.
4. Disable **Dry-Run** and click **Start Upload**.

---

## ⚙️ Configuration Reference

All 6 numeric batch parameters live inside the collapsible **Advanced Settings (Batch & Limits)** section (closed by default, state remembered) with a one-click **Reset defaults** button:

| Parameter | Default | Valid Range | Recommendation |
| :--- | :---: | :---: | :--- |
| **Images / Batch** | `10` | `1 – 10` | Keep `10` to minimize total messages; lower to `4–5` for large 8–10 MB files. |
| **Batch Delay (ms)** | `4000 ms` | `0 – 600000 ms` | `3000–5000 ms` keeps 8,000+ image runs smooth with minimal Discord `429` rate limits. |
| **Retry Delay (ms)** | `10000 ms` | `0 – 600000 ms` | Cooldown before retrying transient network timeouts or Discord `5xx` responses. |
| **Max Retries** | `3` | `1 – 10` | Balanced retry count; persistent failures are isolated for later one-click retry. |
| **Max / Image (MB)** | `10 MB` | `1 – 100 MB` | Standard Discord limit is `10 MB`; raise to `25–50 MB` only on Boost Level 2/3 servers. |
| **Max / Batch (MB)** | `100 MB` | `1 – 200 MB` | Automatically splits batches exceeding this total size to avoid `HTTP 413`. |
| **Safety Countdown** *(Settings ⚙️)* | `60 s` | `10 – 600 s` | Cancellable countdown before Sleep / Hibernate / Shutdown executes after completion. |

---

## 🔒 Security & Privacy

- **100% Local-First:** The embedded Next.js server binds strictly to `127.0.0.1` (loopback only) and validates the `Host` header on every API route.
- **Strict Path Security:** All local thumbnail and log reads enforce single-basename and root-boundary checks to prevent path traversal.
- **Private Token Storage:** Your Discord Bot Token is never logged, never returned to the renderer, and only ever sent directly to `https://discord.com/api/v10`.

---

## 🛠️ Development

Requires **Node.js 22+** on Windows (PowerShell):

```powershell
# 1. Install dependencies
npm.cmd install

# 2. Run local web dev server at http://127.0.0.1:3000
npm.cmd run dev

# 3. Run full quality gates (TypeScript, ESLint, Vitest unit tests, Playwright E2E)
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run test:e2e

# 4. Build optimized Windows x64 NSIS Setup.exe + Portable ZIP
npm.cmd run electron:pack:win
```

### Automated Releases (GitHub Actions)
Publishing a GitHub Release with tag `vX.Y.Z` automatically triggers `.github/workflows/release.yml` on `windows-latest`: runs static & unit quality gates, builds the trimmed Electron + Next.js standalone bundle, smoke-tests the real Windows `.exe`, generates `SHA256SUMS.txt`, and attaches `Setup.exe`, `.blockmap`, `latest.yml`, and `portable.zip` directly to the release.

---

<p align="center">© 2026 Phat Luu. All rights reserved.</p>
