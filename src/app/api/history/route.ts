import { NextRequest, NextResponse } from "next/server";
import { assertLocalhostRequest, errorResponse } from "@/lib/server/api-guard";
import { getJsonStore } from "@/lib/server/runtime";

export async function GET(request: NextRequest) {
  const blocked = assertLocalhostRequest(request);
  if (blocked) return blocked;

  try {
    const history = await getJsonStore().getHistory();
    return NextResponse.json({ history });
  } catch (err) {
    return errorResponse(err, 500);
  }
}
