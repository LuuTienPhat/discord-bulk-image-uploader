import fs from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { resolveSafeLogPath } from "@/lib/server/path-security";
import { getLogsDir } from "@/lib/server/runtime";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ logFile: string }> },
) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const { logFile } = await context.params;
    const inline = request.nextUrl.searchParams.get("inline") === "true";
    const safePath = resolveSafeLogPath(getLogsDir(), logFile);
    const content = await fs.readFile(safePath, "utf8");

    const headers: Record<string, string> = {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    };
    if (!inline) {
      headers["Content-Disposition"] = `attachment; filename="${logFile}"`;
    }

    return new NextResponse(content, {
      status: 200,
      headers,
    });
  } catch (err) {
    return errorResponse(err, 404);
  }
}
