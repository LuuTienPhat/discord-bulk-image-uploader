import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest } from "@/lib/server/api-guard";
import { getUploadManager } from "@/lib/server/runtime";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  return NextResponse.json({
    snapshot: getUploadManager().getSnapshot(),
  });
}
