import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { scanLocalFolder } from "@/lib/server/folder-scanner";
import { getJsonStore, getUploadManager } from "@/lib/server/runtime";
import { ImageFileStatus } from "@/lib/types";

const VALID_FILTERS = new Set([
  "all",
  "pending",
  "uploading",
  "uploaded",
  "failed",
  "oversized",
]);

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const sp = request.nextUrl.searchParams;
    const folderPath = sp.get("path") ?? "";
    const page = Number(sp.get("page") ?? "1") || 1;
    const pageSize = Number(sp.get("pageSize") ?? "24") || 24;
    const maxFileSizeMb = Number(sp.get("maxFileSizeMb") ?? "10") || 10;
    const rawStatus = sp.get("status") ?? "all";
    const statusFilter = (
      VALID_FILTERS.has(rawStatus) ? rawStatus : "all"
    ) as "all" | ImageFileStatus;
    const query = sp.get("q") ?? "";
    const recordRecent = sp.get("recordRecent") === "true";

    const snapshot = getUploadManager().getSnapshot();
    const resolvedRequestPath = folderPath.trim()
      ? path.resolve(folderPath.trim())
      : "";
    const sameFolderAsJob =
      snapshot.config &&
      snapshot.config.folderPath.toLowerCase() ===
        resolvedRequestPath.toLowerCase();

    const result = await scanLocalFolder(folderPath, {
      maxFileSizeMb,
      page,
      pageSize,
      statusFilter,
      query,
      liveStatuses: sameFolderAsJob ? snapshot.fileStatuses : undefined,
    });

    if (recordRecent) {
      await getJsonStore().addRecentFolder(result.summary.folderPath);
    }

    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err, 400);
  }
}
