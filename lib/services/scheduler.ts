// In-process background worker: ticks every 30s, runs due checks, prunes
// old check rows hourly. Started once per server process by instrumentation.ts.
// This module is the single seam to cut when the worker moves out of the
// web process — nothing else knows a scheduler exists.
import { eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { monitors, checks, googleConnections } from "@/lib/db/schema";
import { checkMonitor } from "./monitoring";
import { syncReviews } from "./reviews";
import { googleBusinessEnabled } from "@/lib/gateways/google-business";
import { CHECK_RETENTION_DAYS } from "@/lib/config";

const TICK_MS = 30_000;
const REVIEW_SYNC_INTERVAL_MS = 15 * 60 * 1000;

const g = globalThis as unknown as {
  __beaconSchedulerStarted?: boolean;
  __beaconLastPrune?: number;
  __beaconLastReviewSync?: number;
};

export function startScheduler(): void {
  if (g.__beaconSchedulerStarted) return;
  g.__beaconSchedulerStarted = true;
  console.log("[monitor] scheduler started (tick every 30s)");
  // First tick shortly after boot, then steady interval.
  setTimeout(() => void tick(), 3_000);
  setInterval(() => void tick(), TICK_MS);
}

async function tick(): Promise<void> {
  try {
    const now = Date.now();
    const due = db
      .select()
      .from(monitors)
      .where(eq(monitors.active, true))
      .all()
      .filter(
        (m) =>
          !m.lastCheckedAt ||
          m.lastCheckedAt.getTime() + m.intervalSec * 1000 <= now,
      );
    if (due.length > 0) {
      await Promise.allSettled(due.map((m) => checkMonitor(m)));
    }
    await tickReviews();
    pruneOldChecks();
  } catch (err) {
    console.error("[monitor] tick failed:", err);
  }
}

async function tickReviews(): Promise<void> {
  if (!googleBusinessEnabled()) return;
  const now = Date.now();
  if (g.__beaconLastReviewSync && now - g.__beaconLastReviewSync < REVIEW_SYNC_INTERVAL_MS)
    return;
  g.__beaconLastReviewSync = now;
  const conns = db
    .select()
    .from(googleConnections)
    .where(eq(googleConnections.status, "connected"))
    .all();
  if (conns.length === 0) return;
  // allSettled: one workspace's revoked token must not abort the others;
  // per-connection failures land in lastSyncError inside syncReviews.
  await Promise.allSettled(conns.map((c) => syncReviews(c)));
}

function pruneOldChecks(): void {
  const now = Date.now();
  if (g.__beaconLastPrune && now - g.__beaconLastPrune < 60 * 60 * 1000) return;
  g.__beaconLastPrune = now;
  const cutoff = new Date(now - CHECK_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  db.delete(checks).where(lt(checks.checkedAt, cutoff)).run();
}
