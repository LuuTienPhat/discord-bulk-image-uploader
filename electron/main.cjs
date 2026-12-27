const { app, BrowserWindow, dialog, ipcMain, screen, shell } = require("electron");
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");
const { loadWindowState, saveWindowState } = require("./window-state.cjs");

let autoUpdater = null;
let updaterLoaded = false;
try {
  ({ autoUpdater } = require("electron-updater"));
  updaterLoaded = Boolean(autoUpdater);
} catch {
  autoUpdater = null;
  updaterLoaded = false;
}

const RELEASES_PAGE_URL =
  "https://github.com/LuuTienPhat/discord-bulk-image-uploader/releases";
const SMOKE_TEST = process.env.ELECTRON_SMOKE_TEST === "1";
const PREFERRED_PORT = 47832;

let mainWindow = null;
let serverProcess = null;
let serverPort = null;
let isQuitting = false;
let activeDataDir = "";

let updatePrefs = {
  updateMode: "ask",
  autoCheckUpdates: true,
};

/**
 * Distinguishes an NSIS-installed build (where electron-updater can safely
 * perform differential .blockmap downloads & self-install) from an extracted
 * Portable .zip build or local dev run.
 */
function detectCanAutoInstall() {
  if (!app.isPackaged || !updaterLoaded) return false;
  const appUpdateYml = path.join(process.resourcesPath, "app-update.yml");
  if (!fs.existsSync(appUpdateYml)) return false;
  try {
    const exeDir = path.dirname(process.execPath);
    const entries = fs.readdirSync(exeDir);
    return entries.some((name) => /^uninstall.*\.exe$/i.test(name));
  } catch {
    return false;
  }
}

const canAutoInstall = detectCanAutoInstall();

let updateState = {
  status: "idle",
  currentVersion: app.getVersion(),
  latestVersion: null,
  releaseUrl: RELEASES_PAGE_URL,
  releaseNotes: null,
  percent: 0,
  bytesPerSecond: 0,
  transferred: 0,
  total: 0,
  canAutoInstall,
  checkedAt: null,
  error: null,
};

function broadcastUpdateState(patch) {
  updateState = { ...updateState, ...patch, canAutoInstall };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("updater:state", updateState);
  }
}

/**
 * Always stores data/ and logs/ cleanly inside %APPDATA%\Discord Bulk Image Uploader\
 * so the folder containing the executable stays completely clean and upgrades
 * preserve settings, Bot Token, and run history.
 */
function resolveStorageRoot() {
  if (process.env.APP_STORAGE_ROOT) {
    const customRoot = path.resolve(process.env.APP_STORAGE_ROOT);
    fs.mkdirSync(customRoot, { recursive: true });
    return customRoot;
  }
  return app.getPath("userData");
}

function readSavedBootPrefs(dataDir) {
  try {
    const raw = fs.readFileSync(path.join(dataDir, "settings.json"), "utf8");
    const parsed = JSON.parse(raw);
    return {
      updateMode: parsed.updateMode === "auto" ? "auto" : "ask",
      autoCheckUpdates:
        typeof parsed.autoCheckUpdates === "boolean"
          ? parsed.autoCheckUpdates
          : true,
      locale: parsed.locale === "en" ? "en" : "vi",
    };
  } catch {
    return { updateMode: "ask", autoCheckUpdates: true, locale: "vi" };
  }
}

function getLocalizedWindowTitle(locale) {
  return locale === "en"
    ? "Discord Bulk Image Uploader - Dashboard"
    : "Discord Bulk Image Uploader - Bảng điều khiển";
}

function applyUpdaterPrefs(nextPrefs) {
  updatePrefs = {
    updateMode: nextPrefs.updateMode === "auto" ? "auto" : "ask",
    autoCheckUpdates:
      typeof nextPrefs.autoCheckUpdates === "boolean"
        ? nextPrefs.autoCheckUpdates
        : true,
  };
  if (autoUpdater) {
    autoUpdater.autoDownload = updatePrefs.updateMode === "auto";
    autoUpdater.autoInstallOnAppQuit = updatePrefs.updateMode === "auto";
    autoUpdater.allowPrerelease = false;
  }
}

function listenOnPort(port) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(port, "127.0.0.1", () => {
      const addr = srv.address();
      const boundPort = typeof addr === "object" && addr ? addr.port : port;
      srv.close(() => resolve(boundPort));
    });
  });
}

async function findPreferredOrFreePort(preferredPort) {
  try {
    return await listenOnPort(preferredPort);
  } catch {
    return listenOnPort(0);
  }
}

function httpGetStatus(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode || 0);
    });
    req.on("error", () => resolve(0));
    req.setTimeout(2500, () => {
      req.destroy();
      resolve(0);
    });
  });
}

async function waitForServerReady(baseUrl, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (serverProcess && serverProcess.exitCode !== null) {
      throw new Error(
        `Embedded Next.js server exited early with code ${serverProcess.exitCode}`,
      );
    }
    const status = await httpGetStatus(`${baseUrl}/api/upload/status`);
    if (status === 200) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for embedded server at ${baseUrl}`);
}

function getAppIconPath() {
  if (app.isPackaged) {
    const resIcon = path.join(process.resourcesPath, "icon.png");
    if (fs.existsSync(resIcon)) return resIcon;
  }
  const devIcon = path.join(__dirname, "..", "build", "icon.png");
  return fs.existsSync(devIcon) ? devIcon : undefined;
}

function killServerProcess() {
  if (!serverProcess || serverProcess.killed) return;
  const pid = serverProcess.pid;
  try {
    serverProcess.kill();
  } catch {
    // ignore
  }
  if (process.platform === "win32" && pid) {
    try {
      execFileSync("taskkill", ["/pid", String(pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    } catch {
      // process may already have exited
    }
  }
  serverProcess = null;
}

function resolveStandaloneDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "standalone");
  }
  const staged = path.join(__dirname, "..", "electron-dist", "standalone");
  if (fs.existsSync(path.join(staged, "server.js"))) {
    return staged;
  }
  return path.join(__dirname, "..", ".next", "standalone");
}

function buildLoadingDataUrl(locale = "vi") {
  const title = getLocalizedWindowTitle(locale);
  const subtitle =
    locale === "en"
      ? "Starting local server..."
      : "Đang khởi động máy chủ cục bộ...";
  const html = `<!doctype html>
<html lang="${locale === "en" ? "en" : "vi"}">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  html, body {
    margin: 0; height: 100%; background: #111216; color: #e2e8f0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    display: flex; align-items: center; justify-content: center;
  }
  .box { text-align: center; }
  .spinner {
    width: 44px; height: 44px; margin: 0 auto 18px;
    border-radius: 999px; border: 3px solid rgba(88,101,242,0.22);
    border-top-color: #5865F2; animation: spin 0.8s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  h1 { font-size: 16px; margin: 0 0 6px; font-weight: 700; color: #fff; }
  p { font-size: 12px; margin: 0; color: #94a3b8; }
</style>
</head>
<body>
  <div class="box">
    <div class="spinner"></div>
    <h1>Discord Bulk Image Uploader</h1>
    <p>${subtitle}</p>
  </div>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

async function startEmbeddedServer(storageRoot) {
  const devUrl = process.env.ELECTRON_DEV_URL;
  if (!app.isPackaged && devUrl) {
    return devUrl.replace(/\/+$/, "");
  }

  const standaloneDir = resolveStandaloneDir();
  const serverScript = path.join(standaloneDir, "server.js");
  if (!fs.existsSync(serverScript)) {
    throw new Error(
      `Standalone server not found at: ${serverScript}\nPlease run "npm.cmd run electron:prepare" first.`,
    );
  }

  const dataDir = path.join(storageRoot, "data");
  const logsDir = path.join(storageRoot, "logs");
  activeDataDir = dataDir;
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  serverPort = await findPreferredOrFreePort(PREFERRED_PORT);
  const baseUrl = `http://127.0.0.1:${serverPort}`;

  const logPath = path.join(logsDir, "electron-server.log");
  const logStream = fs.createWriteStream(logPath, { flags: "a" });
  logStream.write(
    `\n[${new Date().toISOString()}] Starting Next.js standalone on ${baseUrl} (data=${dataDir})\n`,
  );

  // Use Electron's built-in Node.js runtime via ELECTRON_RUN_AS_NODE=1
  const childEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    HOSTNAME: "127.0.0.1",
    PORT: String(serverPort),
    APP_DATA_DIR: dataDir,
    APP_LOGS_DIR: logsDir,
  };
  delete childEnv.DISCORD_BOT_TOKEN;

  serverProcess = spawn(process.execPath, [serverScript], {
    cwd: standaloneDir,
    env: childEnv,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  serverProcess.stdout?.on("data", (chunk) => logStream.write(chunk));
  serverProcess.stderr?.on("data", (chunk) => logStream.write(chunk));
  serverProcess.on("exit", (code) => {
    logStream.write(
      `[${new Date().toISOString()}] Standalone server exited with code ${code}\n`,
    );
    logStream.end();
  });

  await waitForServerReady(baseUrl);
  return baseUrl;
}

function setupAutoUpdaterEvents() {
  if (!autoUpdater || !canAutoInstall) return;

  autoUpdater.on("checking-for-update", () => {
    broadcastUpdateState({
      status: "checking",
      error: null,
      checkedAt: new Date().toISOString(),
    });
  });

  autoUpdater.on("update-available", (info) => {
    const version = info?.version || null;
    broadcastUpdateState({
      status: "available",
      latestVersion: version,
      releaseUrl: version
        ? `${RELEASES_PAGE_URL}/tag/v${version}`
        : RELEASES_PAGE_URL,
      releaseNotes:
        typeof info?.releaseNotes === "string" ? info.releaseNotes : null,
      percent: 0,
      error: null,
      checkedAt: new Date().toISOString(),
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    broadcastUpdateState({
      status: "not-available",
      latestVersion: info?.version || app.getVersion(),
      error: null,
      checkedAt: new Date().toISOString(),
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    broadcastUpdateState({
      status: "downloading",
      percent: progress?.percent || 0,
      bytesPerSecond: progress?.bytesPerSecond || 0,
      transferred: progress?.transferred || 0,
      total: progress?.total || 0,
      error: null,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    const version = info?.version || updateState.latestVersion;
    broadcastUpdateState({
      status: "downloaded",
      latestVersion: version,
      percent: 100,
      error: null,
    });
  });

  autoUpdater.on("error", (err) => {
    broadcastUpdateState({
      status: "error",
      error: err instanceof Error ? err.message : String(err),
      checkedAt: new Date().toISOString(),
    });
  });
}

function registerIpcHandlers() {
  ipcMain.on("app:get-meta", (event) => {
    event.returnValue = {
      version: app.getVersion(),
      canAutoInstall,
    };
  });

  ipcMain.handle("app:open-data-dir", async () => {
    if (!activeDataDir) return false;
    await shell.openPath(activeDataDir);
    return true;
  });

  ipcMain.on("app:set-title", (_event, title) => {
    if (
      mainWindow &&
      !mainWindow.isDestroyed() &&
      typeof title === "string" &&
      title.trim()
    ) {
      mainWindow.setTitle(title.trim());
    }
  });

  ipcMain.handle("updater:get-state", () => updateState);

  ipcMain.handle("updater:sync-prefs", (_ev, prefs) => {
    if (prefs && typeof prefs === "object") {
      applyUpdaterPrefs(prefs);
    }
  });

  ipcMain.handle("updater:check", async () => {
    if (!autoUpdater || !canAutoInstall) {
      return updateState;
    }
    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      broadcastUpdateState({
        status: "error",
        error: err instanceof Error ? err.message : String(err),
        checkedAt: new Date().toISOString(),
      });
    }
    return updateState;
  });

  ipcMain.handle("updater:download", async () => {
    if (!autoUpdater || !canAutoInstall) return;
    broadcastUpdateState({ status: "downloading", percent: 0, error: null });
    await autoUpdater.downloadUpdate();
  });

  ipcMain.handle("updater:quit-and-install", () => {
    if (!autoUpdater || !canAutoInstall) return;
    isQuitting = true;
    // Terminate embedded Next.js server first so NSIS never hits a locked file
    killServerProcess();
    setImmediate(() => {
      // isSilent = true (/S overwrite with zero installer wizard), isForceRunAfter = true
      autoUpdater.quitAndInstall(true, true);
    });
  });
}

function createMainWindow(baseUrl, iconPath, storageRoot, initialLocale) {
  const primaryWorkArea = screen.getPrimaryDisplay().workArea;
  const allWorkAreas = screen.getAllDisplays().map((d) => d.workArea);
  const windowStatePath = path.join(storageRoot, "data", "window-state.json");
  const initialState = loadWindowState(
    windowStatePath,
    allWorkAreas,
    primaryWorkArea,
    960,
    600,
  );
  const initialTitle = getLocalizedWindowTitle(initialLocale);

  const win = new BrowserWindow({
    x: initialState.x,
    y: initialState.y,
    width: initialState.width,
    height: initialState.height,
    minWidth: Math.min(960, primaryWorkArea.width),
    minHeight: Math.min(600, primaryWorkArea.height),
    show: false,
    title: initialTitle,
    backgroundColor: "#111216",
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  let lastNormalBounds = {
    x: initialState.x,
    y: initialState.y,
    width: initialState.width,
    height: initialState.height,
  };
  let saveTimer = null;

  const persistCurrentWindowState = () => {
    if (SMOKE_TEST || win.isDestroyed()) return;
    const isMaximized = win.isMaximized();
    if (!isMaximized && !win.isMinimized()) {
      const b = win.getBounds();
      lastNormalBounds = { x: b.x, y: b.y, width: b.width, height: b.height };
    }
    saveWindowState(windowStatePath, {
      ...lastNormalBounds,
      isMaximized,
    });
  };

  const schedulePersistWindowState = () => {
    if (SMOKE_TEST) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      persistCurrentWindowState();
    }, 250);
  };

  win.on("resize", schedulePersistWindowState);
  win.on("move", schedulePersistWindowState);
  win.on("maximize", schedulePersistWindowState);
  win.on("unmaximize", schedulePersistWindowState);
  win.on("close", () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    persistCurrentWindowState();
  });

  if (!SMOKE_TEST) {
    if (initialState.isMaximized) {
      win.maximize();
    }
    win.show();
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (baseUrl && url.startsWith(baseUrl)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 1280,
          height: 860,
          minWidth: 900,
          minHeight: 600,
          backgroundColor: "#111216",
          autoHideMenuBar: true,
          icon: iconPath,
          webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  win.on("closed", () => {
    mainWindow = null;
  });

  return win;
}

const gotSingleLock = SMOKE_TEST || app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    const storageRoot = resolveStorageRoot();
    const iconPath = getAppIconPath();

    const bootPrefs = readSavedBootPrefs(path.join(storageRoot, "data"));
    applyUpdaterPrefs(bootPrefs);
    setupAutoUpdaterEvents();
    registerIpcHandlers();

    mainWindow = createMainWindow("", iconPath, storageRoot, bootPrefs.locale);
    if (!SMOKE_TEST) {
      await mainWindow.loadURL(buildLoadingDataUrl(bootPrefs.locale));
    }

    try {
      const baseUrl = await startEmbeddedServer(storageRoot);

      // Re-bind window open handler with exact baseUrl
      mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith(baseUrl)) {
          return {
            action: "allow",
            overrideBrowserWindowOptions: {
              width: 1280,
              height: 860,
              minWidth: 900,
              minHeight: 600,
              backgroundColor: "#111216",
              autoHideMenuBar: true,
              icon: iconPath,
              webPreferences: {
                preload: path.join(__dirname, "preload.cjs"),
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
              },
            },
          };
        }
        if (/^https?:\/\//i.test(url)) {
          void shell.openExternal(url);
        }
        return { action: "deny" };
      });

      await mainWindow.loadURL(baseUrl);

      // Auto-check for updates silently 3.5s after launch if enabled & installed via NSIS
      if (!SMOKE_TEST && canAutoInstall && updatePrefs.autoCheckUpdates) {
        setTimeout(() => {
          if (autoUpdater && !isQuitting) {
            void autoUpdater.checkForUpdates().catch(() => undefined);
          }
        }, 3500);
      }

      if (SMOKE_TEST) {
        // Wait briefly for client hydration & /api/settings title sync
        await new Promise((r) => setTimeout(r, 800));
        const rootStatus = await httpGetStatus(`${baseUrl}/`);
        const docsStatus = await httpGetStatus(`${baseUrl}/docs`);
        const statusApi = await httpGetStatus(`${baseUrl}/api/upload/status`);
        const tokenApi = await httpGetStatus(`${baseUrl}/api/discord/token`);
        const appInfoApi = await httpGetStatus(`${baseUrl}/api/app/info`);
        const updatesApi = await httpGetStatus(`${baseUrl}/api/app/updates`);
        const pageTitle = await mainWindow.webContents.executeJavaScript(
          "document.title",
        );
        const nativeTitle = mainWindow.getTitle();
        const exeDir = path.dirname(process.execPath);
        const localesDir = path.join(exeDir, "locales");
        const localesCount = fs.existsSync(localesDir)
          ? fs.readdirSync(localesDir).length
          : 0;
        const report = {
          ok:
            rootStatus === 200 &&
            docsStatus === 200 &&
            statusApi === 200 &&
            tokenApi === 200 &&
            appInfoApi === 200 &&
            updatesApi === 200 &&
            updaterLoaded,
          baseUrl,
          storageRoot,
          bootLocale: bootPrefs.locale,
          updaterLoaded,
          canAutoInstall,
          localesCount,
          rootStatus,
          docsStatus,
          statusApi,
          tokenApi,
          appInfoApi,
          updatesApi,
          pageTitle,
          nativeTitle,
          dataDirExists: fs.existsSync(path.join(storageRoot, "data")),
          logsDirExists: fs.existsSync(path.join(storageRoot, "logs")),
          exeDirHasDataClutter: fs.existsSync(path.join(exeDir, "data")),
          exeDirHasLogsClutter: fs.existsSync(path.join(exeDir, "logs")),
        };
        if (process.env.ELECTRON_SMOKE_REPORT) {
          fs.writeFileSync(
            process.env.ELECTRON_SMOKE_REPORT,
            JSON.stringify(report, null, 2),
            "utf8",
          );
        }
        console.log(JSON.stringify(report));
        killServerProcess();
        app.exit(report.ok ? 0 : 1);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (SMOKE_TEST) {
        console.error(msg);
        if (process.env.ELECTRON_SMOKE_REPORT) {
          fs.writeFileSync(
            process.env.ELECTRON_SMOKE_REPORT,
            JSON.stringify({ ok: false, error: msg }, null, 2),
            "utf8",
          );
        }
        killServerProcess();
        app.exit(1);
        return;
      }
      dialog.showErrorBox("Failed to start Discord Bulk Image Uploader", msg);
      killServerProcess();
      app.quit();
    }
  });

  app.on("before-quit", () => {
    isQuitting = true;
    killServerProcess();
  });

  app.on("window-all-closed", () => {
    isQuitting = true;
    killServerProcess();
    app.quit();
  });

  process.on("exit", () => {
    if (!isQuitting) {
      killServerProcess();
    }
  });
}
