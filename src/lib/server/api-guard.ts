import { NextRequest, NextResponse } from "next/server";
import { isLocalhostHost } from "@/lib/server/path-security";

export function assertLocalhostRequest(
  request: NextRequest,
): NextResponse | null {
  const host = request.headers.get("host");
  if (!isLocalhostHost(host)) {
    return NextResponse.json(
      { error: "Access is restricted to localhost (127.0.0.1)." },
      { status: 403 },
    );
  }
  return null;
}

export function errorResponse(err: unknown, fallbackStatus = 400): NextResponse {
  const message =
    err instanceof Error ? err.message : "An unknown error occurred.";
  return NextResponse.json({ error: message }, { status: fallbackStatus });
}
