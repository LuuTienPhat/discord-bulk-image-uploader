const fs = require("fs");
const path = require("path");

const KEEP_LOCALES = new Set(["en-US.pak", "vi.pak"]);
const PRUNE_NODE_MODULES = new Set(["@img", "sharp", "typescript"]);

function getDirSizeBytes(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirSizeBytes(full);
    } else if (entry.isFile()) {
      total += fs.statSync(full).size;
    }
  }
  return total;
}

function copyDirRecursiveSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursiveSync(srcPath, destPath);
    } else if (entry.isSymbolicLink()) {
      const target = fs.readlinkSync(srcPath);
      const resolved = path.resolve(path.dirname(srcPath), target);
      if (!fs.existsSync(resolved)) continue;
      if (fs.statSync(resolved).isDirectory()) {
        copyDirRecursiveSync(resolved, destPath);
      } else {
        fs.copyFileSync(resolved, destPath);
      }
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function stripMapsAndTypesSync(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let saved = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      saved += stripMapsAndTypesSync(full);
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".map") || entry.name.endsWith(".d.ts"))
    ) {
      saved += fs.statSync(full).size;
      fs.unlinkSync(full);
    }
  }
  return saved;
}

/**
 * 1. Copies Next.js standalone bundle (including pruned node_modules) into resources/standalone.
 * 2. Strips unused Chromium locales (keeps en-US.pak + vi.pak only, saving ~46 MB unpacked).
 * 3. Strips unused @img / sharp / typescript & .map/.d.ts from standalone/node_modules (~28 MB unpacked).
 * 4. Verifies critical runtime files and aborts if .env.local is ever detected.
 */
exports.default = async function afterPack(context) {
  const projectRoot = context.packager.projectDir;
  const standaloneSrc = path.join(projectRoot, "electron-dist", "standalone");
  const standaloneDest = path.join(
    context.appOutDir,
    "resources",
    "standalone",
  );

  if (!fs.existsSync(path.join(standaloneSrc, "server.js"))) {
    throw new Error(
      `[afterPack] Missing prepared standalone bundle at ${standaloneSrc}`,
    );
  }

  fs.rmSync(standaloneDest, { recursive: true, force: true });
  console.log(
    `[afterPack] Copying Next.js standalone bundle -> ${standaloneDest}`,
  );
  copyDirRecursiveSync(standaloneSrc, standaloneDest);

  // Optimization 1: Remove unused heavy packages traced by Next.js (unoptimized images + JS runtime)
  let prunedPkgBytes = 0;
  const nmDir = path.join(standaloneDest, "node_modules");
  for (const pkgName of PRUNE_NODE_MODULES) {
    const target = path.join(nmDir, pkgName);
    if (fs.existsSync(target)) {
      prunedPkgBytes += getDirSizeBytes(target);
      fs.rmSync(target, { recursive: true, force: true });
    }
  }
  const strippedExtrasBytes = stripMapsAndTypesSync(nmDir);

  // Optimization 2: Keep only en-US.pak and vi.pak inside Electron's locales/
  let prunedLocaleBytes = 0;
  let removedLocaleCount = 0;
  const localesDir = path.join(context.appOutDir, "locales");
  if (fs.existsSync(localesDir)) {
    for (const file of fs.readdirSync(localesDir)) {
      if (!KEEP_LOCALES.has(file)) {
        const full = path.join(localesDir, file);
        if (fs.statSync(full).isFile()) {
          prunedLocaleBytes += fs.statSync(full).size;
          fs.unlinkSync(full);
          removedLocaleCount++;
        }
      }
    }
  }

  const requiredPaths = [
    path.join(standaloneDest, "server.js"),
    path.join(standaloneDest, ".next", "static"),
    path.join(standaloneDest, "node_modules", "next", "package.json"),
  ];
  for (const reqPath of requiredPaths) {
    if (!fs.existsSync(reqPath)) {
      throw new Error(`[afterPack] Verification failed — missing: ${reqPath}`);
    }
  }

  if (fs.existsSync(path.join(standaloneDest, ".env.local"))) {
    throw new Error("[afterPack] SECURITY ABORT: .env.local detected in package!");
  }

  const totalSavedMb = (
    (prunedPkgBytes + strippedExtrasBytes + prunedLocaleBytes) /
    (1024 * 1024)
  ).toFixed(2);
  console.log(
    `[afterPack] Trimmed ${removedLocaleCount} unused locales (${(prunedLocaleBytes / 1048576).toFixed(1)} MB) + unused standalone deps/maps (${((prunedPkgBytes + strippedExtrasBytes) / 1048576).toFixed(1)} MB) = ${totalSavedMb} MB unpacked saved.`,
  );
};
