import fs from "fs/promises";
import path from "path";
import { ALLOWED_IMAGE_EXTENSIONS } from "@/lib/types";

const EXTENSION_MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

export function isAllowedImageFile(fileName: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  return (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext);
}

export function getImageMimeType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  return EXTENSION_MIME_MAP[ext] ?? "application/octet-stream";
}

function assertSingleBasename(name: string, label: string): void {
  if (!name || !name.trim()) {
    throw new Error(`${label} không được để trống.`);
  }
  if (
    name.includes("..") ||
    name.includes("/") ||
    name.includes("\\") ||
    name.includes("\0") ||
    path.basename(name) !== name
  ) {
    throw new Error(`${label} không hợp lệ (nghi ngờ path traversal).`);
  }
}

function isInsideRoot(rootDir: string, candidatePath: string): boolean {
  const normalizedRoot = path.resolve(rootDir);
  const normalizedCandidate = path.resolve(candidatePath);
  const prefix = normalizedRoot.endsWith(path.sep)
    ? normalizedRoot
    : `${normalizedRoot}${path.sep}`;

  if (process.platform === "win32") {
    return normalizedCandidate
      .toLowerCase()
      .startsWith(prefix.toLowerCase());
  }
  return normalizedCandidate.startsWith(prefix);
}

export function resolveSafeImagePath(
  folderPath: string,
  fileName: string,
  fromUploadedSubfolder = false,
): string {
  if (!folderPath || !folderPath.trim()) {
    throw new Error("Đường dẫn thư mục không được để trống.");
  }
  assertSingleBasename(fileName, "Tên file ảnh");
  if (!isAllowedImageFile(fileName)) {
    throw new Error(`Định dạng file không được hỗ trợ: ${fileName}`);
  }

  const baseRoot = fromUploadedSubfolder
    ? path.resolve(folderPath, "uploaded")
    : path.resolve(folderPath);
  const targetPath = path.resolve(baseRoot, fileName);

  if (!isInsideRoot(baseRoot, targetPath)) {
    throw new Error("Truy cập file ngoài thư mục cho phép bị chặn.");
  }

  return targetPath;
}

export function resolveSafeLogPath(
  logsDir: string,
  logFileName: string,
): string {
  if (!logsDir || !logsDir.trim()) {
    throw new Error("Thư mục log không hợp lệ.");
  }
  assertSingleBasename(logFileName, "Tên file log");
  if (!logFileName.toLowerCase().endsWith(".log")) {
    throw new Error("Chỉ cho phép tải file có phần mở rộng .log.");
  }

  const resolvedLogsDir = path.resolve(logsDir);
  const targetPath = path.resolve(resolvedLogsDir, logFileName);

  if (!isInsideRoot(resolvedLogsDir, targetPath)) {
    throw new Error("Truy cập file log ngoài thư mục logs bị chặn.");
  }

  return targetPath;
}

export function isLocalhostHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) return false;

  // Handle IPv6 loopback with optional port: [::1] or [::1]:3000
  if (trimmed.startsWith("[")) {
    const closingIdx = trimmed.indexOf("]");
    if (closingIdx === -1) return false;
    const ipv6Host = trimmed.slice(1, closingIdx);
    return ipv6Host === "::1";
  }

  const hostWithoutPort = trimmed.split(":")[0];
  return hostWithoutPort === "127.0.0.1" || hostWithoutPort === "localhost";
}

export async function listAvailableDrives(): Promise<string[]> {
  if (process.platform !== "win32") {
    return ["/"];
  }

  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const checks = await Promise.all(
    letters.map(async (letter) => {
      const root = `${letter}:\\`;
      try {
        await fs.access(root);
        return root;
      } catch {
        return null;
      }
    }),
  );

  return checks.filter((d): d is string => d !== null);
}
