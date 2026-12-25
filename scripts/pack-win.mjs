import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function run(cmd, args, cwd = projectRoot, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: "inherit",
      env,
      shell: false,
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with code ${code}`));
    });
  });
}

const pkg = JSON.parse(
  await fs.readFile(path.join(projectRoot, "package.json"), "utf8"),
);
const version = pkg.version;

// 1. Generate multi-resolution app icons
await run(process.execPath, [path.join(projectRoot, "scripts", "generate-icon.mjs")]);

// 2. Build & stage pruned Next.js standalone server
await run(process.execPath, [
  path.join(projectRoot, "scripts", "prepare-standalone.mjs"),
]);

// 3. Build LZMA-maximum NSIS Setup.exe + .blockmap + latest.yml + win-unpacked
const ebBin = path.join(
  projectRoot,
  "node_modules",
  "electron-builder",
  "cli.js",
);
await run(process.execPath, [ebBin, "--win", "nsis", "--x64", "--publish", "never"]);

// 4. Create fast Portable .zip from release/win-unpacked (avoids 7za ultra-deflate hang)
const unpackedDir = path.join(projectRoot, "release", "win-unpacked");
const zipPath = path.join(
  projectRoot,
  "release",
  `Discord-Bulk-Image-Uploader-v${version}-win-x64-portable.zip`,
);
await fs.rm(zipPath, { force: true });

console.log(`[pack-win] Creating portable archive -> ${zipPath}`);
await run("tar.exe", ["-a", "-c", "-f", zipPath, "."], unpackedDir);

const setupPath = path.join(
  projectRoot,
  "release",
  `Discord-Bulk-Image-Uploader-v${version}-win-x64-Setup.exe`,
);
const [setupStat, zipStat] = await Promise.all([
  fs.stat(setupPath),
  fs.stat(zipPath),
]);
console.log(
  `[pack-win] Done! Setup.exe = ${(setupStat.size / 1048576).toFixed(2)} MB | portable.zip = ${(zipStat.size / 1048576).toFixed(2)} MB`,
);
