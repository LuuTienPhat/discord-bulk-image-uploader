import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { getJsonStore } from "@/lib/server/runtime";
import { AppSettings } from "@/lib/types";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const settings = await getJsonStore().getSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    return errorResponse(err, 500);
  }
}

export async function PUT(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const partial = (await request.json()) as Partial<AppSettings>;
    const settings = await getJsonStore().saveSettings(partial);
    return NextResponse.json({ settings });
  } catch (err) {
    return errorResponse(err, 400);
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const sp = request.nextUrl.searchParams;
    const allRecent = sp.get("allRecent") === "true";
    const recentFolder = sp.get("recentFolder");

    if (allRecent) {
      const settings = await getJsonStore().clearRecentFolders();
      return NextResponse.json({ settings });
    }
    if (recentFolder && recentFolder.trim()) {
      const settings = await getJsonStore().removeRecentFolder(recentFolder);
      return NextResponse.json({ settings });
    }

    return NextResponse.json(
      { error: "Missing recentFolder or allRecent=true query parameter." },
      { status: 400 },
    );
  } catch (err) {
    return errorResponse(err, 400);
  }
}
