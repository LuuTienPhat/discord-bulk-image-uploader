const { app, BrowserWindow, dialog, shell } = require("electron");
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const http = require("http");
const net = require("net");
const path = require("path");

let mainWindow = null;
let serverProcess = null;
let serverPort = null;
let isQuitting = false;

const SMOKE_TEST = process.env.ELECTRON_SMOKE_TEST === "1";

function ensureWritableDir(dirPath) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    const probe = path.join(dirPath, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

/**
 * In Windows Portable .exe mode, electron-builder sets PORTABLE_EXECUTABLE_DIR
 * to the folder containing the .exe. Storing data/ and logs/ there makes the app
 * truly portable; falls back safely to %APPDATA% if that folder is read-only.
 */
function resolveStorageRoot() {
  if (process.env.APP_PORTABLE_ROOT) {
    const customRoot = path.resolve(process.env.APP_PORTABLE_ROOT);
    if (ensureWritableDir(customRoot)) {
      return customRoot;
    }
  }

  if (app.isPackaged && process.env.PORTABLE_EXECUTABLE_DIR) {
    const portableDir = path.resolve(process.env.PORTABLE_EXECUTABLE_DIR);
    if (ensureWritableDir(path.join(portableDir, "data"))) {
      return portableDir;
    }
  }

  return app.getPath("userData");
}

function parseEnvFile(filePath) {
  const result = {};
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key) result[key] = val;
    }
  } catch {
    // file absent or unreadable
  }
  return result;
}

function loadOptionalEnv(storageRoot) {
  const merged = {};
  const candidates = [
    path.join(app.getPath("userData"), ".env"),
    path.join(app.getPath("userData"), ".env.local"),
    path.join(storageRoot, ".env"),
    path.join(storageRoot, ".env.local"),
  ];
  for (const filePath of candidates) {
    Object.assign(merged, parseEnvFile(filePath));
  }
  return merged;
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 3000;
      srv.close(() => resolve(port));
    });
  });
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

function buildLoadingDataUrl() {
  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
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
    <p>Đang khởi động máy chủ cục bộ...</p>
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
      `Không tìm thấy server standalone tại: ${serverScript}\nHãy chạy "npm.cmd run electron:prepare" trước.`,
    );
  }

  const dataDir = path.join(storageRoot, "data");
  const logsDir = path.join(storageRoot, "logs");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  const fileEnv = loadOptionalEnv(storageRoot);
  serverPort = await findFreePort();
  const baseUrl = `http://127.0.0.1:${serverPort}`;

  const logPath = path.join(logsDir, "electron-server.log");
  const logStream = fs.createWriteStream(logPath, { flags: "a" });
  logStream.write(
    `\n[${new Date().toISOString()}] Starting Next.js standalone on ${baseUrl} (data=${dataDir})\n`,
  );

  // Use Electron's built-in Node.js runtime via ELECTRON_RUN_AS_NODE=1
  const childEnv = {
    ...fileEnv,
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    HOSTNAME: "127.0.0.1",
    PORT: String(serverPort),
    APP_DATA_DIR: dataDir,
    APP_LOGS_DIR: logsDir,
  };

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

function createMainWindow(baseUrl, iconPath) {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    show: !SMOKE_TEST,
    title: "Discord Bulk Image Uploader",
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

    mainWindow = createMainWindow("", iconPath);
    if (!SMOKE_TEST) {
      await mainWindow.loadURL(buildLoadingDataUrl());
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

      if (SMOKE_TEST) {
        const rootStatus = await httpGetStatus(`${baseUrl}/`);
        const docsStatus = await httpGetStatus(`${baseUrl}/docs`);
        const statusApi = await httpGetStatus(`${baseUrl}/api/upload/status`);
        const tokenApi = await httpGetStatus(`${baseUrl}/api/discord/token`);
        const pageTitle = await mainWindow.webContents.executeJavaScript(
          "document.title",
        );
        const report = {
          ok:
            rootStatus === 200 &&
            docsStatus === 200 &&
            statusApi === 200 &&
            tokenApi === 200,
          baseUrl,
          storageRoot,
          rootStatus,
          docsStatus,
          statusApi,
          tokenApi,
          pageTitle,
          dataDirExists: fs.existsSync(path.join(storageRoot, "data")),
          logsDirExists: fs.existsSync(path.join(storageRoot, "logs")),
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
      dialog.showErrorBox(
        "Không thể khởi động Discord Bulk Image Uploader",
        msg,
      );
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
