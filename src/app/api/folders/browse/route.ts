import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { browseLocalDirectory } from "@/lib/server/folder-scanner";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const targetPath = request.nextUrl.searchParams.get("path") ?? undefined;
    const result = await browseLocalDirectory(targetPath);
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err, 400);
  }
}
