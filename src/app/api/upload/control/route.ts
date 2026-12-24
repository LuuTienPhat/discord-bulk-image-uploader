import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { getUploadManager } from "@/lib/server/runtime";

type ControlAction =
  | "pause"
  | "resume"
  | "stop"
  | "retry-failed"
  | "cancel-power-action"
  | "reset-idle";

export async function POST(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as { action?: ControlAction };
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
      case "reset-idle":
        return NextResponse.json({ snapshot: manager.resetIfIdle() });
      default:
        return NextResponse.json(
          { error: "Lệnh điều khiển không hợp lệ." },
          { status: 400 },
        );
    }
  } catch (err) {
    return errorResponse(err, 400);
  }
}
