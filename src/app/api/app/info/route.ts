import { NextRequest, NextResponse } from "next/server";
import pkg from "../../../../../package.json";
import { assertLocalhostRequest } from "@/lib/server/api-guard";
import { getDataDir, getLogsDir } from "@/lib/server/runtime";

export const REPO_OWNER = "LuuTienPhat";
export const REPO_NAME = "discord-bulk-image-uploader";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  return NextResponse.json({
    version: pkg.version,
    dataDir: getDataDir(),
    logsDir: getLogsDir(),
    repoUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}`,
    releasesUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`,
  });
}
