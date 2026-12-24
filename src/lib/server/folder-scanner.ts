import fs from "fs/promises";
import os from "os";
import path from "path";
import {
  FolderBrowseResult,
  FolderEntry,
  FolderScanPage,
  ImageFileStatus,
  ImageItem,
} from "@/lib/types";
import {
  isAllowedImageFile,
  listAvailableDrives,
} from "@/lib/server/path-security";

export interface ScanFolderOptions {
  maxFileSizeMb?: number;
  page?: number;
  pageSize?: number;
  statusFilter?: "all" | ImageFileStatus;
  query?: string;
  liveStatuses?: Record<string, ImageFileStatus>;
}

const STAT_CONCURRENCY = 128;

async function countImagesInDirSafe(dirPath: string): Promise<number> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    let count = 0;
    for (const entry of entries) {
      if (entry.isFile() && isAllowedImageFile(entry.name)) {
        count++;
      }
    }
    return count;
  } catch {
    return 0;
  }
}

export async function scanAllFolderImages(
  folderPath: string,
  maxFileSizeMb = 10,
  liveStatuses?: Record<string, ImageFileStatus>,
): Promise<{
  resolvedPath: string;
  folderName: string;
  items: ImageItem[];
  uploadedFolderCount: number;
  pendingCount: number;
  oversizedCount: number;
  totalPendingBytes: number;
}> {
  if (!folderPath || !folderPath.trim()) {
    throw new Error("Vui lòng nhập đường dẫn thư mục ảnh.");
  }

  const resolvedPath = path.resolve(folderPath.trim());
  let dirStat;
  try {
    dirStat = await fs.stat(resolvedPath);
  } catch {
    throw new Error(`Thư mục không tồn tại: ${resolvedPath}`);
  }

  if (!dirStat.isDirectory()) {
    throw new Error(`Đường dẫn không phải là thư mục: ${resolvedPath}`);
  }

  const entries = await fs.readdir(resolvedPath, { withFileTypes: true });
  const imageNames: string[] = [];
  let hasUploadedDir = false;

  for (const entry of entries) {
    if (entry.isDirectory() && entry.name.toLowerCase() === "uploaded") {
      hasUploadedDir = true;
      continue;
    }
    if (entry.isFile() && isAllowedImageFile(entry.name)) {
      imageNames.push(entry.name);
    }
  }

  imageNames.sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }),
  );

  const maxBytes = Math.max(1, maxFileSizeMb) * 1024 * 1024;
  const items: ImageItem[] = [];

  for (let i = 0; i < imageNames.length; i += STAT_CONCURRENCY) {
    const slice = imageNames.slice(i, i + STAT_CONCURRENCY);
    const stats = await Promise.all(
      slice.map(async (name) => {
        try {
          const st = await fs.stat(path.join(resolvedPath, name));
          const defaultStatus: ImageFileStatus =
            st.size > maxBytes ? "oversized" : "pending";
          const status =
            defaultStatus === "oversized"
              ? "oversized"
              : (liveStatuses?.[name] ?? defaultStatus);
          return {
            name,
            sizeBytes: st.size,
            lastModifiedMs: st.mtimeMs,
            status,
            inUploadedFolder: false,
          } satisfies ImageItem;
        } catch {
          return null;
        }
      }),
    );

    for (const item of stats) {
      if (item) items.push(item);
    }
  }

  const uploadedFolderCount = hasUploadedDir
    ? await countImagesInDirSafe(path.join(resolvedPath, "uploaded"))
    : 0;

  let pendingCount = 0;
  let oversizedCount = 0;
  let totalPendingBytes = 0;

  for (const item of items) {
    if (item.status === "oversized") {
      oversizedCount++;
    } else if (item.status === "pending" || item.status === "uploading") {
      pendingCount++;
      totalPendingBytes += item.sizeBytes;
    }
  }

  const folderName =
    path.basename(resolvedPath) ||
    resolvedPath.replace(/[^a-zA-Z0-9]/g, "") ||
    "root";

  return {
    resolvedPath,
    folderName,
    items,
    uploadedFolderCount,
    pendingCount,
    oversizedCount,
    totalPendingBytes,
  };
}

export async function scanLocalFolder(
  folderPath: string,
  options: ScanFolderOptions = {},
): Promise<FolderScanPage> {
  const maxFileSizeMb = options.maxFileSizeMb ?? 10;
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(200, Math.max(1, options.pageSize ?? 24));
  const statusFilter = options.statusFilter ?? "all";
  const query = (options.query ?? "").trim().toLowerCase();

  const scan = await scanAllFolderImages(
    folderPath,
    maxFileSizeMb,
    options.liveStatuses,
  );

  // If user specifically filters "uploaded" and files were moved to uploaded/,
  // include files from uploaded/ subfolder so they remain inspectable visually!
  let sourceItems = scan.items;
  if (statusFilter === "uploaded") {
    const uploadedDir = path.join(scan.resolvedPath, "uploaded");
    const uploadedEntries = await fs
      .readdir(uploadedDir, { withFileTypes: true })
      .catch(() => []);
    const movedItems: ImageItem[] = [];
    const movedNames = uploadedEntries
      .filter((e) => e.isFile() && isAllowedImageFile(e.name))
      .map((e) => e.name)
      .sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }),
      );

    for (let i = 0; i < movedNames.length; i += STAT_CONCURRENCY) {
      const slice = movedNames.slice(i, i + STAT_CONCURRENCY);
      const stats = await Promise.all(
        slice.map(async (name) => {
          try {
            const st = await fs.stat(path.join(uploadedDir, name));
            return {
              name,
              sizeBytes: st.size,
              lastModifiedMs: st.mtimeMs,
              status: "uploaded" as const,
              inUploadedFolder: true,
            };
          } catch {
            return null;
          }
        }),
      );
      for (const item of stats) {
        if (item) movedItems.push(item);
      }
    }

    const inRootUploaded = scan.items.filter((i) => i.status === "uploaded");
    const seen = new Set(inRootUploaded.map((i) => i.name.toLowerCase()));
    sourceItems = [
      ...inRootUploaded,
      ...movedItems.filter((m) => !seen.has(m.name.toLowerCase())),
    ];
  }

  const filtered = sourceItems.filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) {
      return false;
    }
    if (query && !item.name.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });

  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pagedItems = filtered.slice(start, start + pageSize);

  return {
    summary: {
      folderPath: scan.resolvedPath,
      folderName: scan.folderName,
      totalImages: scan.items.length,
      pendingCount: scan.pendingCount,
      oversizedCount: scan.oversizedCount,
      uploadedFolderCount: scan.uploadedFolderCount,
      totalPendingBytes: scan.totalPendingBytes,
      scannedAt: new Date().toISOString(),
    },
    items: pagedItems,
    page: safePage,
    pageSize,
    totalFiltered,
    totalPages,
  };
}

export async function browseLocalDirectory(
  targetPath?: string,
): Promise<FolderBrowseResult> {
  const drives = await listAvailableDrives();
  const resolvedPath = targetPath?.trim()
    ? path.resolve(targetPath.trim())
    : os.homedir();

  const stat = await fs.stat(resolvedPath).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`Không thể mở thư mục: ${resolvedPath}`);
  }

  const entries = await fs.readdir(resolvedPath, { withFileTypes: true });
  let imageCountInCurrent = 0;
  const subdirs: string[] = [];

  for (const entry of entries) {
    if (entry.isFile() && isAllowedImageFile(entry.name)) {
      imageCountInCurrent++;
    } else if (
      entry.isDirectory() &&
      !entry.name.startsWith(".") &&
      entry.name !== "$RECYCLE.BIN" &&
      entry.name !== "System Volume Information"
    ) {
      subdirs.push(entry.name);
    }
  }

  subdirs.sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }),
  );

  const directories: FolderEntry[] = await Promise.all(
    subdirs.slice(0, 150).map(async (name) => {
      const fullPath = path.join(resolvedPath, name);
      const imageCount = await countImagesInDirSafe(fullPath);
      const hasUploadedFolder = await fs
        .access(path.join(fullPath, "uploaded"))
        .then(() => true)
        .catch(() => false);
      return {
        name,
        path: fullPath,
        imageCount,
        hasUploadedFolder,
      };
    }),
  );

  const parent = path.dirname(resolvedPath);
  const parentPath = parent !== resolvedPath ? parent : null;

  return {
    currentPath: resolvedPath,
    parentPath,
    drives,
    directories,
    imageCountInCurrent,
  };
}
