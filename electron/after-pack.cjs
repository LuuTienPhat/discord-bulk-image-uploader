const fs = require("fs");
const path = require("path");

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

/**
 * electron-builder automatically strips `node_modules` folders inside `extraResources`.
 * Copying the prepared Next.js standalone directory inside `afterPack` guarantees that
 * `resources/standalone/node_modules` (pruned runtime deps like `next`, `react`, `react-dom`)
 * and `.next/static` are bundled intact into the Windows Portable .exe.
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
    `[afterPack] Copying Next.js standalone bundle (with node_modules) -> ${standaloneDest}`,
  );
  copyDirRecursiveSync(standaloneSrc, standaloneDest);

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

  console.log("[afterPack] Standalone bundle verified cleanly.");
};
