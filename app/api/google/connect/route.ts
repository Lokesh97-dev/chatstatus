// Starts the Google Business Profile OAuth flow. A plain route (not a server
// action) because it redirects to an external host — same shape as
// app/api/stripe/checkout. CSRF: random state in an httpOnly cookie, verified
// by the callback.
import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getWorkspaceForUser } from "@/lib/services/workspace";
import { buildAuthUrl, googleBusinessEnabled } from "@/lib/gateways/google-business";
import { appUrl, plan } from "@/lib/config";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  void req;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.redirect(`${appUrl()}/login`, 303);

  if (!googleBusinessEnabled()) {
    return NextResponse.redirect(
      `${appUrl()}/dashboard/reviews?error=${encodeURIComponent("Google integration is not configured")}`,
      303,
    );
  }

  const workspace = getWorkspaceForUser(session.user.id, session.user.name);
  if (plan(workspace.plan).reviewRepliesPerMonth <= 0) {
    return NextResponse.redirect(
      `${appUrl()}/dashboard/reviews?error=${encodeURIComponent("Review replies require the Pro or Business plan")}`,
      303,
    );
  }

  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(buildAuthUrl(state), 303);
  res.cookies.set("google_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: appUrl().startsWith("https"),
    maxAge: 600,
    path: "/api/google",
  });
  return res;
}
