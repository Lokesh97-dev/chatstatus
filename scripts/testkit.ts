/**
 * Verification helpers (read/write the local DB directly).
 *   npx tsx scripts/testkit.ts info
 *   npx tsx scripts/testkit.ts set-interval 30
 *   npx tsx scripts/testkit.ts poll-monitor <monitorId> <up|down> <timeoutSec>
 *   npx tsx scripts/testkit.ts set-usage <n>
 *   npx tsx scripts/testkit.ts alerts
 *   npx tsx scripts/testkit.ts incidents
 *   npx tsx scripts/testkit.ts seed-review <rating 1-5> <comment...>
 *   npx tsx scripts/testkit.ts reviews
 *   npx tsx scripts/testkit.ts sync-reviews
 *   npx tsx scripts/testkit.ts set-reply-usage <n>
 *   npx tsx scripts/testkit.ts set-google-token-expiry <unix-ms>
 */
import { eq } from "drizzle-orm";
import { db, sqlite } from "../lib/db";
import {
  bots,
  monitors,
  workspaces,
  statusPages,
  alerts,
  incidents,
  googleConnections,
  reviews,
  reviewReplies,
} from "../lib/db/schema";
import { newId } from "../lib/domain/ids";
import { currentMonth } from "../lib/services/metering";
import { crawlSite } from "../lib/services/crawler";

const [cmd, ...args] = process.argv.slice(2);

function info() {
  const ws = db.select().from(workspaces).all()[0];
  const bot = db.select().from(bots).all()[0];
  const mons = db.select().from(monitors).all();
  const page = db.select().from(statusPages).all()[0];
  const gconn = db.select().from(googleConnections).all()[0];
  const reviewCount = db.select().from(reviews).all().length;
  const replyCount = db.select().from(reviewReplies).all().length;
  console.log(
    JSON.stringify(
      {
        workspaceId: ws?.id,
        plan: ws?.plan,
        botId: bot?.id,
        statusSlug: page?.slug,
        googleConnection: gconn
          ? {
              id: gconn.id,
              status: gconn.status,
              locationName: gconn.locationName,
              autoPost: gconn.autoPost,
              lastSyncedAt: gconn.lastSyncedAt,
              lastSyncError: gconn.lastSyncError,
            }
          : null,
        reviewCount,
        replyCount,
        monitors: mons.map((m) => ({
          id: m.id,
          name: m.name,
          url: m.url,
          status: m.status,
          intervalSec: m.intervalSec,
          lastCheckedAt: m.lastCheckedAt,
        })),
      },
      null,
      2,
    ),
  );
}

async function pollMonitor(id: string, want: string, timeoutSec: number) {
  const deadline = Date.now() + timeoutSec * 1000;
  for (;;) {
    const m = db.select().from(monitors).where(eq(monitors.id, id)).get();
    if (!m) throw new Error("monitor not found");
    process.stdout.write(
      `status=${m.status} failCount=${m.failCount} lastChecked=${m.lastCheckedAt?.toISOString() ?? "never"}\n`,
    );
    if (m.status === want) {
      console.log(`OK: monitor is ${want}`);
      return;
    }
    if (Date.now() > deadline) throw new Error(`timeout waiting for status=${want}`);
    await new Promise((r) => setTimeout(r, 5000));
  }
}

switch (cmd) {
  case "info":
    info();
    break;
  case "set-interval": {
    const sec = Number(args[0] || 30);
    sqlite.prepare(`UPDATE monitors SET interval_sec = ?`).run(sec);
    console.log(`OK: all monitor intervals set to ${sec}s`);
    break;
  }
  case "poll-monitor": {
    const [id, want, timeout] = args;
    pollMonitor(id, want, Number(timeout || 120))
      .then(() => process.exit(0))
      .catch((e) => {
        console.error(String(e));
        process.exit(1);
      });
    break;
  }
  case "set-usage": {
    const n = Number(args[0] ?? 0);
    const ws = db.select().from(workspaces).all()[0];
    sqlite
      .prepare(
        `INSERT INTO usage (workspace_id, month, messages) VALUES (?, ?, ?)
         ON CONFLICT (workspace_id, month) DO UPDATE SET messages = ?`,
      )
      .run(ws.id, currentMonth(), n, n);
    console.log(`OK: usage for ${ws.id} ${currentMonth()} = ${n}`);
    break;
  }
  case "set-url": {
    const [id, url] = args;
    sqlite.prepare(`UPDATE monitors SET url = ? WHERE id = ?`).run(url, id);
    console.log(`OK: monitor ${id} url = ${url}`);
    break;
  }
  case "crawl": {
    crawlSite(args[0], Number(args[1] || 10))
      .then((pages) => {
        console.log(
          JSON.stringify(
            pages.map((p) => ({ url: p.url, title: p.title, chars: p.text.length })),
            null,
            2,
          ),
        );
        process.exit(0);
      })
      .catch((e) => {
        console.error(String(e));
        process.exit(1);
      });
    break;
  }
  case "alerts":
    console.log(JSON.stringify(db.select().from(alerts).all(), null, 2));
    break;
  case "incidents":
    console.log(JSON.stringify(db.select().from(incidents).all(), null, 2));
    break;
  case "seed-review": {
    // Insert a fake review directly — verifies AI drafting without Google.
    const rating = Math.max(1, Math.min(5, Number(args[0] || 5)));
    const comment = args.slice(1).join(" ") || null;
    const ws = db.select().from(workspaces).all()[0];
    const id = newId("rev");
    db.insert(reviews)
      .values({
        id,
        workspaceId: ws.id,
        googleReviewId: `test/${id}`,
        reviewerName: "Test Reviewer",
        rating,
        comment,
        googleCreateTime: new Date(),
        createdAt: new Date(),
      })
      .run();
    console.log(`OK: seeded review ${id} (${rating}/5)${comment ? `: ${comment}` : " (rating only)"}`);
    break;
  }
  case "reviews":
    console.log(
      JSON.stringify(
        {
          reviews: db.select().from(reviews).all(),
          replies: db.select().from(reviewReplies).all(),
        },
        null,
        2,
      ),
    );
    break;
  case "sync-reviews": {
    const conn = db.select().from(googleConnections).all()[0];
    if (!conn) {
      console.error("no google connection found");
      process.exit(1);
    }
    import("../lib/services/reviews").then(({ syncReviews }) =>
      syncReviews(conn)
        .then((r) => {
          console.log(`OK: sync added ${r.added} review(s)`);
          process.exit(0);
        })
        .catch((e) => {
          console.error(String(e));
          process.exit(1);
        }),
    );
    break;
  }
  case "set-reply-usage": {
    const n = Number(args[0] ?? 0);
    const ws = db.select().from(workspaces).all()[0];
    sqlite
      .prepare(
        `INSERT INTO usage (workspace_id, month, replies) VALUES (?, ?, ?)
         ON CONFLICT (workspace_id, month) DO UPDATE SET replies = ?`,
      )
      .run(ws.id, currentMonth(), n, n);
    console.log(`OK: reply usage for ${ws.id} ${currentMonth()} = ${n}`);
    break;
  }
  case "set-google-token-expiry": {
    const ts = Number(args[0] ?? 0);
    sqlite.prepare(`UPDATE google_connections SET token_expires_at = ?`).run(ts);
    console.log(`OK: all google connection tokens expire at ${new Date(ts).toISOString()}`);
    break;
  }
  default:
    console.error("unknown command");
    process.exit(1);
}
