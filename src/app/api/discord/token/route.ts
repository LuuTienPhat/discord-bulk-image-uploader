import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { DiscordRestClient } from "@/lib/server/discord-transport";
import { getDataDir, isGlobalMockMode } from "@/lib/server/runtime";
import {
  clearSavedBotToken,
  getBotTokenStatus,
  normalizeBotTokenInput,
  saveBotToken,
} from "@/lib/server/token-store";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  const status = getBotTokenStatus(getDataDir());
  return NextResponse.json(status);
}

export async function POST(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as { token?: string };
    const cleaned = normalizeBotTokenInput(body.token ?? "");
    if (!cleaned) {
      return NextResponse.json(
        { error: "Please enter a Discord Bot Token." },
        { status: 400 },
      );
    }

    if (!isGlobalMockMode()) {
      const verifier = new DiscordRestClient(cleaned);
      const bot = await verifier.getBotUser();
      if (!bot.connected) {
        return NextResponse.json(
          {
            error:
              bot.error ||
              "Discord rejected this Bot Token (401 Unauthorized). Please verify it and try again.",
          },
          { status: 400 },
        );
      }

      await saveBotToken(getDataDir(), cleaned);
      return NextResponse.json({
        saved: true,
        ...getBotTokenStatus(getDataDir()),
        bot,
      });
    }

    await saveBotToken(getDataDir(), cleaned);
    return NextResponse.json({
      saved: true,
      ...getBotTokenStatus(getDataDir()),
    });
  } catch (err) {
    return errorResponse(err, 400);
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    await clearSavedBotToken(getDataDir());
    return NextResponse.json({
      cleared: true,
      ...getBotTokenStatus(getDataDir()),
    });
  } catch (err) {
    return errorResponse(err, 500);
  }
}
