import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { reviews, reviewReplies } from "@/lib/db/schema";
import { plan } from "@/lib/config";
import { replyQuota } from "@/lib/services/metering";
import { aiEnabled } from "@/lib/gateways/llm";
import {
  approveAndPostReply,
  dismissReview,
  editReplyDraft,
  regenerateReplyDraft,
} from "@/lib/actions";
import {
  Card,
  CardBody,
  CardHeader,
  PageTitle,
  Badge,
  Button,
  Textarea,
  Label,
  ErrorBanner,
} from "@/components/ui";
import { Stars } from "@/components/stars";

export const dynamic = "force-dynamic";

export default async function ReviewDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { id } = await params;
  const { error } = await searchParams;
  const p = plan(workspace.plan);
  if (p.reviewRepliesPerMonth <= 0) notFound();

  const review = db.select().from(reviews).where(eq(reviews.id, id)).get();
  if (!review || review.workspaceId !== workspace.id) notFound();

  const reply = db
    .select()
    .from(reviewReplies)
    .where(eq(reviewReplies.reviewId, review.id))
    .get();
  const quota = replyQuota(workspace);
  const posted = reply?.status === "posted";

  return (
    <div>
      <PageTitle
        title={`Review from ${review.reviewerName}`}
        subtitle={review.googleCreateTime.toLocaleString()}
        action={
          !posted ? (
            <form action={dismissReview}>
              <input type="hidden" name="reviewId" value={review.id} />
              <Button variant="secondary">
                {review.dismissedAt ? "Un-dismiss" : "Dismiss — no reply needed"}
              </Button>
            </form>
          ) : undefined
        }
      />

      <div className="space-y-4">
        <ErrorBanner message={error} />

        <Card>
          <CardHeader
            title="The review"
            action={<Stars rating={review.rating} />}
          />
          <CardBody>
            {review.comment ? (
              <p className="whitespace-pre-wrap text-sm text-gray-700">{review.comment}</p>
            ) : (
              <p className="text-sm italic text-gray-400">
                Rating only — the reviewer left no text.
              </p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Your reply"
            subtitle={
              posted
                ? `Posted to Google ${reply!.postedAt?.toLocaleString() ?? ""}`
                : reply
                  ? reply.source === "ai"
                    ? "AI draft — edit freely, then approve to post"
                    : "Your draft — approve to post"
                  : "No draft yet"
            }
            action={
              posted ? (
                <Badge color="green">posted</Badge>
              ) : reply?.status === "error" ? (
                <Badge color="red">post failed</Badge>
              ) : reply ? (
                <Badge color="amber">draft</Badge>
              ) : undefined
            }
          />
          <CardBody className="space-y-4">
            {reply?.status === "error" && reply.postError ? (
              <ErrorBanner message={`Last post attempt failed: ${reply.postError}`} />
            ) : null}

            {posted ? (
              <p className="whitespace-pre-wrap text-sm text-gray-700">{reply!.text}</p>
            ) : (
              <>
                <form action={editReplyDraft} className="space-y-3">
                  <input type="hidden" name="reviewId" value={review.id} />
                  <div>
                    <Label>Reply text</Label>
                    <Textarea
                      name="text"
                      rows={5}
                      defaultValue={reply?.text ?? ""}
                      placeholder="Write a reply, or generate an AI draft below."
                      required
                    />
                  </div>
                  <Button variant="secondary">Save draft</Button>
                </form>

                <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
                  {aiEnabled() && review.comment ? (
                    <form action={regenerateReplyDraft}>
                      <input type="hidden" name="reviewId" value={review.id} />
                      <Button variant="secondary">
                        {reply ? "Regenerate with AI" : "Generate AI draft"}
                      </Button>
                    </form>
                  ) : null}
                  {reply ? (
                    <form action={approveAndPostReply}>
                      <input type="hidden" name="reviewId" value={review.id} />
                      <Button>Approve &amp; post to Google</Button>
                    </form>
                  ) : null}
                  {aiEnabled() && review.comment ? (
                    <p className="text-xs text-gray-400">
                      Generating uses 1 of your {quota.limit} monthly AI replies (
                      {quota.limit - quota.used} left).
                    </p>
                  ) : null}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
