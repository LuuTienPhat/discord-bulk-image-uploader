import { NextRequest } from "next/server";
import { assertLocalhostRequest } from "@/lib/server/api-guard";
import { getUploadManager } from "@/lib/server/runtime";
import { SSEEvent } from "@/lib/types";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  const encoder = new TextEncoder();
  const manager = getUploadManager();

  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const send = (event: SSEEvent) => {
        if (closed) return;
        try {
          const payload = `event: ${event.type}\ndata: ${JSON.stringify(event.payload)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          closeAll();
        }
      };

      const unsubscribe = manager.subscribe(send);
      const heartbeat = setInterval(() => {
        send({ type: "ping", payload: { ts: Date.now() } });
      }, 15_000);

      const closeAll = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream already closed by client
        }
      };

      cleanup = closeAll;
      request.signal.addEventListener("abort", closeAll, { once: true });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
