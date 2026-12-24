import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { createDiscordTransport } from "@/lib/server/runtime";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ guildId: string }> },
) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const { guildId } = await context.params;
    const dryRun = request.nextUrl.searchParams.get("dryRun") === "true";
    const transport = createDiscordTransport({ dryRun });
    const payload = await transport.getGuildChannelsWithCategories(guildId);
    return NextResponse.json(payload);
  } catch (err) {
    return errorResponse(err, 502);
  }
}
