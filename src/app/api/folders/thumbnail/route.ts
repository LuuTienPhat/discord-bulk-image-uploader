import fs from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import {
  getImageMimeType,
  resolveSafeImagePath,
} from "@/lib/server/path-security";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const sp = request.nextUrl.searchParams;
    const dir = sp.get("dir") ?? "";
    const file = sp.get("file") ?? "";
    const uploadedOnly = sp.get("uploaded") === "true";

    let filePath = resolveSafeImagePath(dir, file, uploadedOnly);
    let buffer: Buffer;

    try {
      buffer = await fs.readFile(filePath);
    } catch {
      // Bidirectional fallback:
      // - If uploaded=false and file was just moved to uploaded/, serve from uploaded/.
      // - If uploaded=true (e.g. moveToUploaded=false), serve seamlessly from root folder.
      try {
        filePath = resolveSafeImagePath(dir, file, !uploadedOnly);
        buffer = await fs.readFile(filePath);
      } catch {
        return NextResponse.json(
          { error: "Không tìm thấy file ảnh." },
          { status: 404 },
        );
      }
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": getImageMimeType(file),
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return errorResponse(err, 400);
  }
}
