// Google OAuth callback: verifies state, exchanges the code for tokens, and
// stores the workspace's connection. Note: the account/location listing APIs
// have a default quota of 0 until Google's manual Business Profile API access
// approval is granted — a 429 here means "approval pending", not a bug.
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { googleConnections } from "@/lib/db/schema";
import { newId } from "@/lib/domain/ids";
import { getWorkspaceForUser } from "@/lib/services/workspace";
import { syncReviews } from "@/lib/services/reviews";
import {
  exchangeCodeForTokens,
  listAccounts,
  listLocations,
  googleBusinessEnabled,
} from "@/lib/gateways/google-business";
import { appUrl } from "@/lib/config";

export const runtime = "nodejs";

function back(params: string): NextResponse {
  return NextResponse.redirect(`${appUrl()}/dashboard/reviews${params}`, 303);
}

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.redirect(`${appUrl()}/login`, 303);
  if (!googleBusinessEnabled())
    return back(`?error=${encodeURIComponent("Google integration is not configured")}`);

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const cookieState = req.cookies.get("google_oauth_state")?.value;

  if (oauthError)
    return back(`?error=${encodeURIComponent(`Google sign-in failed: ${oauthError}`)}`);
  if (!code || !state || !cookieState || state !== cookieState)
    return back(`?error=${encodeURIComponent("Sign-in session expired — please try again")}`);

  const workspace = getWorkspaceForUser(session.user.id, session.user.name);

  try {
    const tokens = await exchangeCodeForTokens(code);
    if (!tokens.refreshToken)
      return back(
        `?error=${encodeURIComponent("Google did not grant offline access — please try connecting again")}`,
      );

    const base = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      tokenExpiresAt: new Date(Date.now() + tokens.expiresInSec * 1000),
      scope: tokens.scope,
      lastSyncError: null as string | null,
    };

    // One connection per workspace: replace any existing row wholesale.
    db.delete(googleConnections)
      .where(eq(googleConnections.workspaceId, workspace.id))
      .run();
    const connId = newId("gconn");
    db.insert(googleConnections)
      .values({
        id: connId,
        workspaceId: workspace.id,
        ...base,
        status: "pending_location",
        createdAt: new Date(),
      })
      .run();

    // Resolve account + locations. Approval-gated: a 429/403 here leaves the
    // row as pending_location with the error recorded, and the UI explains.
    const accounts = await listAccounts(tokens.accessToken);
    if (accounts.length === 0)
      return back(
        `?error=${encodeURIComponent("No Google Business account found — make sure this Google account manages a Business Profile")}`,
      );
    const accountName = accounts[0].name;
    const locations = await listLocations(tokens.accessToken, accountName);
    db.update(googleConnections)
      .set({ googleAccountId: accountName })
      .where(eq(googleConnections.id, connId))
      .run();

    if (locations.length === 0)
      return back(
        `?error=${encodeURIComponent("No business locations found on this Google account")}`,
      );

    if (locations.length === 1) {
      db.update(googleConnections)
        .set({
          locationId: locations[0].name,
          locationName: locations[0].title,
          status: "connected",
        })
        .where(eq(googleConnections.id, connId))
        .run();
      const conn = db
        .select()
        .from(googleConnections)
        .where(eq(googleConnections.id, connId))
        .get()!;
      await syncReviews(conn).catch((err) =>
        console.error("[reviews] first sync failed:", err),
      );
      return back("?connected=1");
    }

    // Multiple locations: the reviews page renders a picker (v1 supports one).
    return back("");
  } catch (err) {
    console.error("[reviews] OAuth callback failed:", err);
    db.update(googleConnections)
      .set({ lastSyncError: String(err) })
      .where(eq(googleConnections.workspaceId, workspace.id))
      .run();
    return back(
      `?error=${encodeURIComponent("Connecting to Google failed — if you just set this up, Google's Business Profile API approval may still be pending")}`,
    );
  }
}
