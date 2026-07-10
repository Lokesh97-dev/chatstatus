// Thin HTTP adapter: JSON in, stream out. All chat behavior lives in
// lib/services/chat — this file only translates HTTP ↔ the use case.
import { NextRequest, NextResponse } from "next/server";
import { handleChatMessage, type ChatRequest } from "@/lib/services/chat";

export const runtime = "nodejs";

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0] : "").trim() || "local";
}

export async function POST(req: NextRequest) {
  let body: Omit<ChatRequest, "clientIp">;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const result = await handleChatMessage({ ...body, clientIp: clientIp(req) });

  if (!result.ok) {
    const { status, error, quotaExceeded } = result;
    return NextResponse.json(
      quotaExceeded ? { error, quotaExceeded } : { error },
      { status },
    );
  }

  return new Response(result.stream, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-beacon-sources": encodeURIComponent(JSON.stringify(result.sources)),
    },
  });
}
