// Google Business Profile adapter — the only file that talks to Google's
// OAuth and Business Profile APIs. Note the API straddles two generations:
// accounts/locations live on the v1 APIs (mybusinessaccountmanagement /
// mybusinessbusinessinformation), review list/reply only exist on the legacy
// v4 endpoint (mybusiness.googleapis.com/v4).
//
// Plain fetch (not safeFetch) on purpose: the SSRF guard exists for
// user-supplied URLs; these hosts are hardcoded and trusted.
import { appUrl } from "@/lib/config";

const SCOPE = "https://www.googleapis.com/auth/business.manage";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const ACCOUNTS_API = "https://mybusinessaccountmanagement.googleapis.com/v1";
const LOCATIONS_API = "https://mybusinessbusinessinformation.googleapis.com/v1";
const REVIEWS_API = "https://mybusiness.googleapis.com/v4";

export function googleBusinessEnabled(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

function redirectUri(): string {
  return `${appUrl()}/api/google/callback`;
}

/** access_type=offline + prompt=consent are required — without both Google
 * omits the refresh_token, which silently breaks token renewal. */
export function buildAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${AUTH_URL}?${params}`;
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      ...body,
    }),
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const err = String(data.error || res.status);
    throw new GoogleApiError(err, String(data.error_description || ""), res.status);
  }
  return data;
}

export class GoogleApiError extends Error {
  constructor(
    public code: string,
    description: string,
    public httpStatus: number,
  ) {
    super(`Google API error ${code}${description ? `: ${description}` : ""}`);
  }
}

export async function exchangeCodeForTokens(code: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresInSec: number;
  scope: string;
}> {
  const data = await tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(),
  });
  return {
    accessToken: String(data.access_token),
    refreshToken: String(data.refresh_token || ""),
    expiresInSec: Number(data.expires_in || 3600),
    scope: String(data.scope || SCOPE),
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  expiresInSec: number;
}> {
  const data = await tokenRequest({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  return {
    accessToken: String(data.access_token),
    expiresInSec: Number(data.expires_in || 3600),
  };
}

/** Best-effort revoke on disconnect — polite OAuth behavior, failures ignored. */
export async function revokeToken(token: string): Promise<void> {
  await fetch(`${REVOKE_URL}?token=${encodeURIComponent(token)}`, {
    method: "POST",
  }).catch(() => undefined);
}

async function apiGet(accessToken: string, url: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = (data.error ?? {}) as Record<string, unknown>;
    throw new GoogleApiError(
      String(err.status || res.status),
      String(err.message || ""),
      res.status,
    );
  }
  return data;
}

export async function listAccounts(
  accessToken: string,
): Promise<{ name: string; accountName: string }[]> {
  const data = await apiGet(accessToken, `${ACCOUNTS_API}/accounts`);
  const accounts = (data.accounts ?? []) as { name?: string; accountName?: string }[];
  return accounts.map((a) => ({
    name: String(a.name || ""),
    accountName: String(a.accountName || ""),
  }));
}

export async function listLocations(
  accessToken: string,
  accountName: string,
): Promise<{ name: string; title: string }[]> {
  const data = await apiGet(
    accessToken,
    `${LOCATIONS_API}/${accountName}/locations?readMask=name,title&pageSize=100`,
  );
  const locations = (data.locations ?? []) as { name?: string; title?: string }[];
  return locations.map((l) => ({
    name: String(l.name || ""),
    title: String(l.title || ""),
  }));
}

export interface GoogleReview {
  reviewId: string; // full resource name, e.g. accounts/.../locations/.../reviews/xyz
  reviewerName: string;
  rating: number; // 1-5
  comment: string | null;
  createTime: Date;
  updateTime: Date | null;
}

const STAR_TO_NUMBER: Record<string, number> = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
};

/** Lists reviews for a location. `locationName` is "accounts/123/locations/456"
 * (the v4 API uses the same account/location path segments). */
export async function listReviews(
  accessToken: string,
  locationName: string,
  pageToken?: string,
): Promise<{ reviews: GoogleReview[]; nextPageToken?: string }> {
  const params = new URLSearchParams({ pageSize: "50" });
  if (pageToken) params.set("pageToken", pageToken);
  const data = await apiGet(
    accessToken,
    `${REVIEWS_API}/${locationName}/reviews?${params}`,
  );
  const rows = (data.reviews ?? []) as Record<string, unknown>[];
  return {
    reviews: rows.map((r) => {
      const reviewer = (r.reviewer ?? {}) as Record<string, unknown>;
      return {
        reviewId: String(r.name || ""),
        reviewerName: String(reviewer.displayName || "Anonymous"),
        rating: STAR_TO_NUMBER[String(r.starRating)] ?? 0,
        comment: r.comment ? String(r.comment) : null,
        createTime: new Date(String(r.createTime)),
        updateTime: r.updateTime ? new Date(String(r.updateTime)) : null,
      };
    }),
    nextPageToken: data.nextPageToken ? String(data.nextPageToken) : undefined,
  };
}

/** Posts (or overwrites) the business reply on a review. `reviewName` is the
 * full review resource name from GoogleReview.reviewId. */
export async function postReply(
  accessToken: string,
  reviewName: string,
  text: string,
): Promise<void> {
  const res = await fetch(`${REVIEWS_API}/${reviewName}/reply`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ comment: text }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const err = (data.error ?? {}) as Record<string, unknown>;
    throw new GoogleApiError(
      String(err.status || res.status),
      String(err.message || ""),
      res.status,
    );
  }
}
