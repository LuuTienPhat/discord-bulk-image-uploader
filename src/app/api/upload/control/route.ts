import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { getUploadManager } from "@/lib/server/runtime";
import { PostUploadAction } from "@/lib/types";

type ControlAction =
  | "pause"
  | "resume"
  | "stop"
  | "retry-failed"
  | "cancel-power-action"
  | "set-post-upload-action"
  | "reset-idle";

export async function POST(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as {
      action?: ControlAction;
      postUploadAction?: PostUploadAction;
      powerCountdownSeconds?: number;
    };
    const manager = getUploadManager();

    switch (body.action) {
      case "pause":
        return NextResponse.json({ snapshot: manager.pause() });
      case "resume":
        return NextResponse.json({ snapshot: manager.resume() });
      case "stop":
        return NextResponse.json({ snapshot: manager.stop() });
      case "retry-failed": {
        const snapshot = await manager.retryFailed();
        return NextResponse.json({ snapshot }, { status: 202 });
      }
      case "cancel-power-action":
        return NextResponse.json({ snapshot: manager.cancelPowerAction() });
      case "set-post-upload-action": {
        const nextPowerAction: PostUploadAction =
          body.postUploadAction === "sleep" ||
          body.postUploadAction === "hibernate" ||
          body.postUploadAction === "shutdown"
            ? body.postUploadAction
            : "none";
        const countdown =
          typeof body.powerCountdownSeconds === "number" &&
          body.powerCountdownSeconds > 0
            ? Math.min(600, Math.max(10, Math.round(body.powerCountdownSeconds)))
            : undefined;
        return NextResponse.json({
          snapshot: manager.setPostUploadAction(nextPowerAction, countdown),
        });
      }
      case "reset-idle":
        return NextResponse.json({ snapshot: manager.resetIfIdle() });
      default:
        return NextResponse.json(
          { error: "Invalid control action." },
          { status: 400 },
        );
    }
  } catch (err) {
    return errorResponse(err, 400);
  }
}
