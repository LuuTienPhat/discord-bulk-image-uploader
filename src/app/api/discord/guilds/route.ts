import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { createDiscordTransport } from "@/lib/server/runtime";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const dryRun = request.nextUrl.searchParams.get("dryRun") === "true";
    const transport = createDiscordTransport({ dryRun });
    const guilds = await transport.getGuilds();
    return NextResponse.json({ guilds });
  } catch (err) {
    return errorResponse(err, 502);
  }
}
