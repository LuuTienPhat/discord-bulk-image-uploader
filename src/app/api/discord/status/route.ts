import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import {
  createDiscordTransport,
  isGlobalMockMode,
} from "@/lib/server/runtime";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const dryRun = request.nextUrl.searchParams.get("dryRun") === "true";
    const transport = createDiscordTransport({ dryRun });
    const bot = await transport.getBotUser();

    return NextResponse.json({
      bot,
      globalMockMode: isGlobalMockMode(),
      defaultChannelId: (process.env.DEFAULT_CHANNEL_ID ?? "").trim(),
    });
  } catch (err) {
    return errorResponse(err, 500);
  }
}
