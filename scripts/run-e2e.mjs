import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const port = process.env.E2E_PORT || "3100";
const baseUrl = `http://127.0.0.1:${port}`;

async function waitForServer(url, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/upload/status`);
      if (res.ok) return;
    } catch {
      // keep polling until Next.js server binds
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Next.js server at ${url}`);
}

const nextBin = path.join(
  projectRoot,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);
const playwrightBin = path.join(
  projectRoot,
  "node_modules",
  "@playwright",
  "test",
  "cli.js",
);

const server = spawn(
  process.execPath,
  [nextBin, "start", "-H", "127.0.0.1", "-p", port],
  {
    cwd: projectRoot,
    stdio: "ignore",
    env: {
      ...process.env,
      DISCORD_MOCK_MODE: "true",
      APP_DATA_DIR: "./.tmp-e2e-data",
      APP_LOGS_DIR: "./.tmp-e2e-logs",
    },
  },
);

let exitCode = 1;
try {
  await waitForServer(baseUrl);
  const args = [playwrightBin, "test", ...process.argv.slice(2)];
  exitCode = await new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: projectRoot,
      stdio: "inherit",
      env: {
        ...process.env,
        E2E_SERVER_READY: "1",
        E2E_BASE_URL: baseUrl,
      },
    });
    child.on("exit", (code) => resolve(code ?? 1));
  });
} finally {
  server.kill();
}

process.exit(exitCode);
