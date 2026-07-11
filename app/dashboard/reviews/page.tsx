import Link from "next/link";
import { desc, eq, isNull } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { googleConnections, reviews, reviewReplies } from "@/lib/db/schema";
import { plan } from "@/lib/config";
import { replyQuota } from "@/lib/services/metering";
import { googleBusinessEnabled, listLocations } from "@/lib/gateways/google-business";
import { ensureFreshToken } from "@/lib/services/reviews";
import {
  confirmGoogleLocation,
  disconnectGoogleAccount,
  dismissReview,
  toggleAutoPost,
} from "@/lib/actions";
import {
  Card,
  CardBody,
  CardHeader,
  PageTitle,
  Badge,
  Button,
  LinkButton,
  Select,
  Label,
  EmptyState,
  ErrorBanner,
} from "@/components/ui";
import { Stars } from "@/components/stars";

export const dynamic = "force-dynamic";

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { error, connected } = await searchParams;
  const p = plan(workspace.plan);

  if (p.reviewRepliesPerMonth <= 0) {
    return (
      <div>
        <PageTitle title="Reviews" subtitle="AI-drafted replies to your Google reviews" />
        <EmptyState
          title="Review replies are a Pro feature"
          hint="Connect your Google Business Profile and let AI draft replies to every review — you approve before anything is posted."
        >
          <LinkButton href="/dashboard/billing" className="mt-2">
            Upgrade to Pro
          </LinkButton>
        </EmptyState>
      </div>
    );
  }

  const conn = db
    .select()
    .from(googleConnections)
    .where(eq(googleConnections.workspaceId, workspace.id))
    .get();

  // Not connected yet (or feature not configured server-side).
  if (!conn || conn.status === "pending") {
    return (
      <div>
        <PageTitle title="Reviews" subtitle="AI-drafted replies to your Google reviews" />
        <div className="space-y-4">
          <ErrorBanner message={error} />
          <Card>
            <CardHeader
              title="Connect Google Business Profile"
              subtitle="Beacon reads your reviews and drafts a reply for each — you approve before anything is posted."
            />
            <CardBody>
              {googleBusinessEnabled() ? (
                <form action="/api/google/connect" method="POST">
                  <Button>Connect Google account</Button>
                </form>
              ) : (
                <p className="text-sm text-gray-500">
                  This feature isn&apos;t available yet — check back soon.
                </p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    );
  }

  // Connected but multiple locations — pick one (v1 supports a single location).
  if (conn.status === "pending_location") {
    let locations: { name: string; title: string }[] = [];
    let locError: string | null = null;
    try {
      const token = await ensureFreshToken(conn);
      locations = await listLocations(token, conn.googleAccountId || "");
    } catch (err) {
      locError = String(err);
    }
    return (
      <div>
        <PageTitle title="Reviews" subtitle="AI-drafted replies to your Google reviews" />
        <div className="space-y-4">
          <ErrorBanner message={error || locError} />
          <Card>
            <CardHeader
              title="Choose a location"
              subtitle="Your Google account manages several business locations — pick the one to manage reviews for."
            />
            <CardBody>
              <form action={confirmGoogleLocation} className="flex max-w-md items-end gap-2">
                <div className="flex-1">
                  <Label>Location</Label>
                  <Select name="locationId" required>
                    {locations.map((l) => (
                      <option key={l.name} value={l.name}>
                        {l.title || l.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button>Connect</Button>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    );
  }

  // Revoked / error → reconnect banner.
  const reconnectBanner =
    conn.status === "revoked" || conn.status === "error" ? (
      <Card>
        <CardBody className="flex items-center justify-between gap-4">
          <p className="text-sm text-amber-800">
            {conn.status === "revoked"
              ? "Access to your Google account was revoked — reconnect to resume syncing reviews."
              : "Something went wrong syncing with Google — try reconnecting."}
          </p>
          <form action="/api/google/connect" method="POST">
            <Button variant="secondary">Reconnect</Button>
          </form>
        </CardBody>
      </Card>
    ) : null;

  const quota = replyQuota(workspace);
  const rows = db
    .select({ review: reviews, reply: reviewReplies })
    .from(reviews)
    .leftJoin(reviewReplies, eq(reviewReplies.reviewId, reviews.id))
    .where(eq(reviews.workspaceId, workspace.id))
    .orderBy(desc(reviews.googleCreateTime))
    .limit(200)
    .all();

  const needsAttention = rows.filter(
    (r) => !r.review.dismissedAt && (!r.reply || r.reply.status === "draft" || r.reply.status === "error"),
  );
  const done = rows.filter(
    (r) => r.review.dismissedAt || (r.reply && r.reply.status === "posted"),
  );

  return (
    <div>
      <PageTitle
        title="Reviews"
        subtitle={`${conn.locationName || "Your business"} · ${quota.used} of ${quota.limit} AI replies used this month`}
        action={
          <div className="flex items-center gap-2">
            <form action={toggleAutoPost}>
              <Button variant="secondary">
                {conn.autoPost ? "Auto-post: on" : "Auto-post: off"}
              </Button>
            </form>
            <form action={disconnectGoogleAccount}>
              <Button variant="danger">Disconnect</Button>
            </form>
          </div>
        }
      />

      <div className="space-y-4">
        <ErrorBanner message={error} />
        {connected ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
            Google Business Profile connected — reviews sync automatically every 15 minutes.
          </div>
        ) : null}
        {reconnectBanner}
        {conn.autoPost ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            Auto-post is on: new reviews get an AI reply posted publicly without your
            approval. Most teams should leave this off.
          </div>
        ) : null}

        {rows.length === 0 ? (
          <EmptyState
            title="No reviews yet"
            hint="Reviews sync every 15 minutes. New Google reviews will appear here with an AI-drafted reply ready for your approval."
          />
        ) : (
          <>
            <Card>
              <CardHeader
                title="Needs attention"
                subtitle={
                  needsAttention.length === 0
                    ? "All caught up"
                    : `${needsAttention.length} review(s) awaiting a reply`
                }
              />
              {needsAttention.length > 0 ? (
                <CardBody className="divide-y divide-gray-100 !p-0">
                  {needsAttention.map(({ review, reply }) => (
                    <div key={review.id} className="flex items-start gap-3 px-5 py-3.5">
                      <Stars rating={review.rating} />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/dashboard/reviews/${review.id}`}
                          className="text-sm font-medium text-gray-800 hover:text-brand-700"
                        >
                          {review.reviewerName}
                        </Link>
                        <p className="mt-0.5 line-clamp-2 text-sm text-gray-600">
                          {review.comment || <em className="text-gray-400">Rating only — no text</em>}
                        </p>
                        <p className="mt-0.5 text-[11px] text-gray-400">
                          {review.googleCreateTime.toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {reply?.status === "error" ? (
                          <Badge color="red">post failed</Badge>
                        ) : reply ? (
                          <Badge color="amber">draft ready</Badge>
                        ) : (
                          <Badge color="gray">no reply</Badge>
                        )}
                        <form action={dismissReview}>
                          <input type="hidden" name="reviewId" value={review.id} />
                          <button className="text-xs text-gray-400 hover:text-gray-600">
                            Dismiss
                          </button>
                        </form>
                      </div>
                    </div>
                  ))}
                </CardBody>
              ) : null}
            </Card>

            {done.length > 0 ? (
              <Card>
                <CardHeader title="Handled" subtitle="Posted replies and dismissed reviews" />
                <CardBody className="divide-y divide-gray-100 !p-0">
                  {done.slice(0, 20).map(({ review, reply }) => (
                    <div key={review.id} className="flex items-start gap-3 px-5 py-3">
                      <Stars rating={review.rating} />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/dashboard/reviews/${review.id}`}
                          className="text-sm text-gray-700 hover:text-brand-700"
                        >
                          {review.reviewerName}
                        </Link>
                        <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">
                          {review.comment || "Rating only"}
                        </p>
                      </div>
                      {reply?.status === "posted" ? (
                        <Badge color="green">replied</Badge>
                      ) : (
                        <Badge color="gray">dismissed</Badge>
                      )}
                    </div>
                  ))}
                </CardBody>
              </Card>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
