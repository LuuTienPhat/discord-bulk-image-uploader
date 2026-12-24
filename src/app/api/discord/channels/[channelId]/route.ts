import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { DiscordApiError } from "@/lib/server/discord-transport";
import { createDiscordTransport } from "@/lib/server/runtime";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ channelId: string }> },
) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const { channelId } = await context.params;
    if (!channelId?.trim()) {
      return NextResponse.json(
        { error: "Channel ID không được để trống." },
        { status: 400 },
      );
    }
    const dryRun = request.nextUrl.searchParams.get("dryRun") === "true";
    const transport = createDiscordTransport({ dryRun });
    const channel = await transport.getChannel(channelId);
    return NextResponse.json({ channel });
  } catch (err) {
    if (err instanceof DiscordApiError) {
      return errorResponse(err, err.status >= 400 && err.status < 600 ? err.status : 404);
    }
    return errorResponse(err, 404);
  }
}
