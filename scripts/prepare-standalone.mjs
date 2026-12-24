import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const nextBin = path.join(
  projectRoot,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);

const EXCLUDED_BASENAMES = new Set([
  ".env",
  ".env.local",
  ".env.development.local",
  ".env.production.local",
  ".env.test.local",
  "data",
  "logs",
  ".tmp-e2e-data",
  ".tmp-e2e-logs",
  "release",
  "electron-dist",
  ".git",
]);

function runNextBuildStandalone() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [nextBin, "build"], {
      cwd: projectRoot,
      stdio: "inherit",
      env: {
        ...process.env,
        NEXT_OUTPUT_STANDALONE: "true",
      },
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`next build exited with code ${code}`));
    });
  });
}

async function copyDirFiltered(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    if (EXCLUDED_BASENAMES.has(entry.name)) {
      continue;
    }
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDirFiltered(srcPath, destPath);
    } else if (entry.isSymbolicLink()) {
      const target = await fs.readlink(srcPath);
      const resolved = path.resolve(path.dirname(srcPath), target);
      const stat = await fs.stat(resolved).catch(() => null);
      if (!stat) continue;
      if (stat.isDirectory()) {
        await copyDirFiltered(resolved, destPath);
      } else {
        await fs.copyFile(resolved, destPath);
      }
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

console.log("[prepare-standalone] Building Next.js standalone bundle...");
await runNextBuildStandalone();

const standaloneSrc = path.join(projectRoot, ".next", "standalone");
const staticSrc = path.join(projectRoot, ".next", "static");
const publicSrc = path.join(projectRoot, "public");
const standaloneDest = path.join(projectRoot, "electron-dist", "standalone");

await fs.access(path.join(standaloneSrc, "server.js"));
await fs.rm(standaloneDest, { recursive: true, force: true });

console.log("[prepare-standalone] Copying standalone server bundle...");
await copyDirFiltered(standaloneSrc, standaloneDest);

console.log("[prepare-standalone] Copying .next/static assets...");
await copyDirFiltered(staticSrc, path.join(standaloneDest, ".next", "static"));

const hasPublic = await fs
  .stat(publicSrc)
  .then((s) => s.isDirectory())
  .catch(() => false);
if (hasPublic) {
  console.log("[prepare-standalone] Copying public/ assets...");
  await copyDirFiltered(publicSrc, path.join(standaloneDest, "public"));
}

// Verify critical runtime pieces exist and zero secrets leaked
await fs.access(path.join(standaloneDest, "server.js"));
await fs.access(path.join(standaloneDest, ".next", "static"));
await fs.access(path.join(standaloneDest, "node_modules", "next"));

const leakedEnv = await fs
  .access(path.join(standaloneDest, ".env.local"))
  .then(() => true)
  .catch(() => false);
if (leakedEnv) {
  throw new Error("SECURITY ABORT: .env.local was found inside standalone bundle!");
}

console.log(
  `[prepare-standalone] Ready: ${standaloneDest}`,
);
