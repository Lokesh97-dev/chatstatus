// Google review sync, AI draft generation, and reply posting.
// Called by the scheduler (periodic sync), server actions, and OAuth callback.
import { and, count, eq, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { googleConnections, reviews, reviewReplies, workspaces } from "@/lib/db/schema";
import { newId } from "@/lib/domain/ids";
import { buildReviewReplyPrompt } from "@/lib/domain/review-prompt";
import { plan } from "@/lib/config";
import { aiEnabled, streamText } from "@/lib/gateways/llm";
import {
  refreshAccessToken,
  listReviews,
  postReply,
  GoogleApiError,
} from "@/lib/gateways/google-business";
import { incrementReplies, replyQuota } from "./metering";
import type { Workspace } from "./workspace";

export type GoogleConnection = typeof googleConnections.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type ReviewReply = typeof reviewReplies.$inferSelect;

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

/** Returns a valid access token, refreshing and persisting it if it expires
 * within 5 minutes. On invalid_grant (user revoked access in their Google
 * account) marks the connection revoked and throws. */
export async function ensureFreshToken(conn: GoogleConnection): Promise<string> {
  const expiresAt = conn.tokenExpiresAt?.getTime() ?? 0;
  if (conn.accessToken && expiresAt - TOKEN_REFRESH_BUFFER_MS > Date.now()) {
    return conn.accessToken;
  }
  if (!conn.refreshToken) throw new Error("Connection has no refresh token");
  try {
    const fresh = await refreshAccessToken(conn.refreshToken);
    const tokenExpiresAt = new Date(Date.now() + fresh.expiresInSec * 1000);
    db.update(googleConnections)
      .set({ accessToken: fresh.accessToken, tokenExpiresAt })
      .where(eq(googleConnections.id, conn.id))
      .run();
    return fresh.accessToken;
  } catch (err) {
    if (err instanceof GoogleApiError && err.code === "invalid_grant") {
      db.update(googleConnections)
        .set({ status: "revoked" })
        .where(eq(googleConnections.id, conn.id))
        .run();
    }
    throw err;
  }
}

/** Pulls all reviews for the connection's location, upserting each (reviewers
 * can edit reviews, so comment/updateTime refresh on conflict — reply state
 * lives in reviewReplies and is untouched). New reviews with text get an AI
 * draft immediately if the plan/quota/API allow; if autoPost is on, the draft
 * is also posted to Google right away. */
export async function syncReviews(conn: GoogleConnection): Promise<{ added: number }> {
  if (conn.status !== "connected" || !conn.locationId) return { added: 0 };
  const workspace = db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, conn.workspaceId))
    .get();
  if (!workspace) return { added: 0 };

  try {
    const accessToken = await ensureFreshToken(conn);
    const newReviewIds: string[] = [];
    let pageToken: string | undefined;

    do {
      const page = await listReviews(accessToken, conn.locationId, pageToken);
      for (const r of page.reviews) {
        if (!r.reviewId) continue;
        const existing = db
          .select()
          .from(reviews)
          .where(
            and(
              eq(reviews.workspaceId, conn.workspaceId),
              eq(reviews.googleReviewId, r.reviewId),
            ),
          )
          .get();
        if (existing) {
          // Reviewers can edit: refresh content, leave reply state alone.
          if (
            r.updateTime &&
            r.updateTime.getTime() !== existing.googleUpdateTime?.getTime()
          ) {
            db.update(reviews)
              .set({ comment: r.comment, googleUpdateTime: r.updateTime, rating: r.rating })
              .where(eq(reviews.id, existing.id))
              .run();
          }
        } else {
          const id = newId("rev");
          db.insert(reviews)
            .values({
              id,
              workspaceId: conn.workspaceId,
              googleReviewId: r.reviewId,
              reviewerName: r.reviewerName,
              rating: r.rating,
              comment: r.comment,
              googleCreateTime: r.createTime,
              googleUpdateTime: r.updateTime,
              createdAt: new Date(),
            })
            .run();
          newReviewIds.push(id);
        }
      }
      pageToken = page.nextPageToken;
    } while (pageToken);

    // Auto-draft (and optionally auto-post) new text reviews.
    for (const reviewId of newReviewIds) {
      const review = db.select().from(reviews).where(eq(reviews.id, reviewId)).get()!;
      if (!review.comment) continue; // rating-only: nothing to reply to with AI
      try {
        const draft = await generateDraft(review, workspace);
        if (draft && conn.autoPost) {
          await postApprovedReply(review.id, workspace);
        }
      } catch (err) {
        console.error(`[reviews] draft/post failed for ${review.id}:`, err);
      }
    }

    db.update(googleConnections)
      .set({ lastSyncedAt: new Date(), lastSyncError: null })
      .where(eq(googleConnections.id, conn.id))
      .run();
    return { added: newReviewIds.length };
  } catch (err) {
    db.update(googleConnections)
      .set({ lastSyncedAt: new Date(), lastSyncError: String(err) })
      .where(eq(googleConnections.id, conn.id))
      .run();
    throw err;
  }
}

const REFUSAL_SUFFIX = "Sorry — I can't help with that request.";

/** Generates an AI draft reply for a review. Returns null (without writing
 * anything) when AI is disabled, quota is exhausted, or the model refuses —
 * so a refusal can never be auto-posted to a public listing. */
export async function generateDraft(
  review: Review,
  workspace: Workspace,
): Promise<ReviewReply | null> {
  if (!aiEnabled()) return null;
  if (!review.comment) return null;
  if (!replyQuota(workspace).allowed) return null;

  const { system, user } = buildReviewReplyPrompt(workspace.name, {
    reviewerName: review.reviewerName,
    rating: review.rating,
    comment: review.comment,
  });

  let text = "";
  for await (const delta of streamText({
    model: plan(workspace.plan).chatModel,
    system,
    turns: [{ role: "user", content: user }],
    maxTokens: 400,
  })) {
    text += delta;
  }
  text = text.trim();
  incrementReplies(workspace.id);

  if (!text || text.includes(REFUSAL_SUFFIX)) return null;

  const existing = db
    .select()
    .from(reviewReplies)
    .where(eq(reviewReplies.reviewId, review.id))
    .get();
  const now = new Date();
  if (existing) {
    db.update(reviewReplies)
      .set({ text, source: "ai", status: "draft", postError: null, updatedAt: now })
      .where(eq(reviewReplies.id, existing.id))
      .run();
    return db.select().from(reviewReplies).where(eq(reviewReplies.id, existing.id)).get()!;
  }
  const id = newId("rrep");
  db.insert(reviewReplies)
    .values({
      id,
      reviewId: review.id,
      workspaceId: workspace.id,
      text,
      source: "ai",
      status: "draft",
      createdAt: now,
      updatedAt: now,
    })
    .run();
  return db.select().from(reviewReplies).where(eq(reviewReplies.id, id)).get()!;
}

/** Posts the current draft to Google. Throws on failure (after recording it
 * on the reply row) so callers can surface the error. */
export async function postApprovedReply(
  reviewId: string,
  workspace: Workspace,
): Promise<void> {
  const review = db.select().from(reviews).where(eq(reviews.id, reviewId)).get();
  if (!review || review.workspaceId !== workspace.id) throw new Error("Review not found");
  const reply = db
    .select()
    .from(reviewReplies)
    .where(eq(reviewReplies.reviewId, reviewId))
    .get();
  if (!reply || !reply.text.trim()) throw new Error("No reply draft to post");

  const conn = db
    .select()
    .from(googleConnections)
    .where(eq(googleConnections.workspaceId, workspace.id))
    .get();
  if (!conn || conn.status !== "connected") throw new Error("Google account not connected");

  try {
    const accessToken = await ensureFreshToken(conn);
    await postReply(accessToken, review.googleReviewId, reply.text);
    db.update(reviewReplies)
      .set({ status: "posted", postedAt: new Date(), postError: null, updatedAt: new Date() })
      .where(eq(reviewReplies.id, reply.id))
      .run();
  } catch (err) {
    db.update(reviewReplies)
      .set({ status: "error", postError: String(err), updatedAt: new Date() })
      .where(eq(reviewReplies.id, reply.id))
      .run();
    throw err;
  }
}

/** Reviews awaiting action (no reply yet, or an unposted draft), excluding
 * dismissed ones — drives the nav badge. */
export function pendingReplyCount(workspaceId: string): number {
  const row = db
    .select({ n: count() })
    .from(reviews)
    .leftJoin(reviewReplies, eq(reviewReplies.reviewId, reviews.id))
    .where(
      and(
        eq(reviews.workspaceId, workspaceId),
        isNull(reviews.dismissedAt),
        or(isNull(reviewReplies.id), eq(reviewReplies.status, "draft")),
      ),
    )
    .get();
  return row?.n ?? 0;
}
