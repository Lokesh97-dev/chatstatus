import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Development-only endpoint used to verify the uptime pipeline:
// GET returns 200 or 500 depending on a toggle; POST ?mode=down|up flips it.
const g = globalThis as unknown as { __testTargetDown?: boolean };

function enabled() {
  return process.env.NODE_ENV !== "production" || process.env.BEACON_TEST_ROUTES === "1";
}

export async function GET() {
  if (!enabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (g.__testTargetDown) {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function POST(req: NextRequest) {
  if (!enabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const mode = req.nextUrl.searchParams.get("mode");
  g.__testTargetDown = mode === "down";
  return NextResponse.json({ ok: true, down: g.__testTargetDown });
}
