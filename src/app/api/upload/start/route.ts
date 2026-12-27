import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { DiscordApiError } from "@/lib/server/discord-transport";
import { getUploadManager } from "@/lib/server/runtime";
import { UploadConfig } from "@/lib/types";

export async function POST(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as Partial<UploadConfig>;
    if (!body.folderPath?.trim()) {
      return NextResponse.json(
        { error: "Please select an image folder before starting." },
        { status: 400 },
      );
    }
    if (!body.channelId?.trim()) {
      return NextResponse.json(
        { error: "Please select a Discord channel or enter a Channel ID." },
        { status: 400 },
      );
    }

    const config: UploadConfig = {
      folderPath: body.folderPath.trim(),
      channelId: body.channelId.trim(),
      channelName: body.channelName?.trim() || body.channelId.trim(),
      guildName: body.guildName?.trim(),
      batchSize: Number(body.batchSize ?? 10),
      uploadDelayMs: Number(body.uploadDelayMs ?? 4000),
      retryDelayMs: Number(body.retryDelayMs ?? 10000),
      maxRetries: Number(body.maxRetries ?? 3),
      maxFileSizeMb: Number(body.maxFileSizeMb ?? 10),
      maxBatchPayloadMb: Number(body.maxBatchPayloadMb ?? 100),
      moveToUploaded: Boolean(body.moveToUploaded ?? true),
      dryRun: Boolean(body.dryRun ?? false),
      postUploadAction:
        body.postUploadAction === "sleep" ||
        body.postUploadAction === "hibernate" ||
        body.postUploadAction === "shutdown"
          ? body.postUploadAction
          : "none",
      powerCountdownSeconds:
        typeof body.powerCountdownSeconds === "number" &&
        body.powerCountdownSeconds > 0
          ? body.powerCountdownSeconds
          : undefined,
      simulateFailureOnBatch:
        typeof body.simulateFailureOnBatch === "number"
          ? body.simulateFailureOnBatch
          : undefined,
    };

    const snapshot = await getUploadManager().start(config);
    return NextResponse.json({ snapshot }, { status: 202 });
  } catch (err) {
    if (err instanceof DiscordApiError) {
      return errorResponse(err, err.status >= 400 && err.status < 600 ? err.status : 400);
    }
    return errorResponse(err, 409);
  }
}
