/**
 * Seeds a demo workspace so the product is explorable immediately:
 *   email: demo@beacon.app  ·  password: demo1234
 * Run: npm run db:push && npm run seed
 */
import { eq } from "drizzle-orm";
import { db, sqlite } from "../lib/db";
import {
  user,
  workspaces,
  bots,
  sources,
  monitors,
  checks,
  statusPages,
  incidents,
  incidentUpdates,
} from "../lib/db/schema";
import { newId } from "../lib/domain/ids";
import { indexSourceContent } from "../lib/services/retrieval";
import { auth } from "../lib/auth";

const DEMO_EMAIL = "demo@beacon.app";
const DEMO_PASSWORD = "demo1234";
const BASE = process.env.APP_URL || "http://localhost:3000";

async function main() {
  // 1. Demo user (via better-auth so the password hash is correct)
  let demoUser = db.select().from(user).where(eq(user.email, DEMO_EMAIL)).get();
  if (!demoUser) {
    await auth.api.signUpEmail({
      body: { email: DEMO_EMAIL, password: DEMO_PASSWORD, name: "Demo Founder" },
    });
    demoUser = db.select().from(user).where(eq(user.email, DEMO_EMAIL)).get();
    console.log("✓ created demo user", DEMO_EMAIL);
  } else {
    console.log("• demo user exists");
  }
  if (!demoUser) throw new Error("Failed to create demo user");

  // 2. Workspace
  let ws = db.select().from(workspaces).where(eq(workspaces.ownerId, demoUser.id)).get();
  if (!ws) {
    const id = newId("ws");
    db.insert(workspaces)
      .values({ id, name: "Taskflow", ownerId: demoUser.id, plan: "free", createdAt: new Date() })
      .run();
    ws = db.select().from(workspaces).where(eq(workspaces.id, id)).get()!;
    console.log("✓ created workspace Taskflow");
  }

  // 3. Bot with indexed knowledge (same content as /test-site)
  let bot = db.select().from(bots).where(eq(bots.workspaceId, ws.id)).get();
  if (!bot) {
    const botId = newId("bot");
    db.insert(bots)
      .values({
        id: botId,
        workspaceId: ws.id,
        name: "Taskflow Assistant",
        siteUrl: `${BASE}/test-site/index.html`,
        color: "#079257",
        welcomeMessage: "Hi! I'm the Taskflow assistant. Ask me about pricing, features, or your account.",
        createdAt: new Date(),
      })
      .run();
    bot = db.select().from(bots).where(eq(bots.id, botId)).get()!;

    const sourceId = newId("src");
    db.insert(sources)
      .values({
        id: sourceId,
        botId: bot.id,
        type: "text",
        title: "Taskflow docs & FAQ",
        status: "ready",
        createdAt: new Date(),
      })
      .run();
    const pages = [
      {
        url: `${BASE}/test-site/index.html`,
        title: "Taskflow — Overview",
        text: "Taskflow is a task management tool for small software teams. Create boards, assign tasks, track sprints, and ship faster. Taskflow includes unlimited boards on every plan, real-time collaboration, and keyboard-first navigation. Teams use Taskflow to run weekly sprints, triage bugs, and plan roadmaps.",
      },
      {
        url: `${BASE}/test-site/pricing.html`,
        title: "Taskflow — Pricing",
        text: "Taskflow has three plans. The Starter plan is free forever and includes up to 5 team members and unlimited boards. The Team plan costs 8 dollars per user per month and adds sprint reports, time tracking, and priority support. The Enterprise plan costs 20 dollars per user per month and adds SSO with SAML, audit logs, and a 99.9 percent uptime SLA. Annual billing saves 20 percent. Full refund within 30 days of purchase.",
      },
      {
        url: `${BASE}/test-site/help.html`,
        title: "Taskflow — Help & FAQ",
        text: "How do I invite a teammate? Open Settings, choose Members, click Invite member, and enter their email address. The invitation link expires after 7 days. Starter plans can have up to 5 members. Does Taskflow support SSO? Yes, single sign-on with SAML 2.0 including Okta, Azure AD and Google Workspace is available on the Enterprise plan, under Settings then Security then Single Sign-On. How do I export data? Export all boards and tasks as CSV or JSON from Settings then Data export. Refund policy: all paid plans include a 30 day money-back guarantee.",
      },
    ];
    const n = indexSourceContent(bot.id, sourceId, pages);
    db.update(sources).set({ pageCount: pages.length }).where(eq(sources.id, sourceId)).run();
    console.log(`✓ created bot with ${n} indexed chunks`);
  }

  // 4. Monitors
  const existingMonitors = db.select().from(monitors).where(eq(monitors.workspaceId, ws.id)).all();
  let healthMonitorId: string;
  let flakyMonitorId: string;
  if (existingMonitors.length === 0) {
    healthMonitorId = newId("mon");
    flakyMonitorId = newId("mon");
    db.insert(monitors)
      .values([
        {
          id: healthMonitorId,
          workspaceId: ws.id,
          name: "Taskflow Web",
          url: `${BASE}/api/health`,
          intervalSec: 300,
          createdAt: new Date(),
        },
        {
          id: flakyMonitorId,
          workspaceId: ws.id,
          name: "Taskflow API",
          url: `${BASE}/api/test-target`,
          intervalSec: 300,
          createdAt: new Date(),
        },
      ])
      .run();
    console.log("✓ created 2 monitors");
  } else {
    healthMonitorId = existingMonitors[0].id;
    flakyMonitorId = existingMonitors[1]?.id ?? existingMonitors[0].id;
  }

  // 5. Synthetic 90-day check history (so uptime bars look real)
  const checkCount = sqlite
    .prepare(`SELECT COUNT(*) AS n FROM checks WHERE monitor_id = ?`)
    .get(healthMonitorId) as { n: number };
  if (checkCount.n < 100) {
    const insert = sqlite.prepare(
      `INSERT INTO checks (monitor_id, ok, http_status, response_ms, error, checked_at) VALUES (?, ?, ?, ?, ?, ?)`,
    );
    const tx = sqlite.transaction(() => {
      const now = Date.now();
      for (let day = 90; day >= 1; day--) {
        for (let i = 0; i < 4; i++) {
          const ts = now - day * 24 * 60 * 60 * 1000 + i * 6 * 60 * 60 * 1000;
          // A rough day 10 days ago (matches the seeded resolved incident)
          const bad = day === 10 && i < 2;
          insert.run(
            healthMonitorId,
            bad ? 0 : 1,
            bad ? 503 : 200,
            80 + Math.floor(Math.random() * 200),
            bad ? "HTTP 503" : null,
            ts,
          );
          insert.run(
            flakyMonitorId,
            1,
            200,
            60 + Math.floor(Math.random() * 150),
            null,
            ts,
          );
        }
      }
    });
    tx();
    console.log("✓ seeded 90 days of check history");
  }

  // 6. Status page
  let page = db.select().from(statusPages).where(eq(statusPages.workspaceId, ws.id)).get();
  if (!page) {
    db.insert(statusPages)
      .values({
        id: newId("sp"),
        workspaceId: ws.id,
        slug: "taskflow",
        title: "Taskflow Status",
        description: "Live status for Taskflow services",
        monitorIds: JSON.stringify([healthMonitorId, flakyMonitorId]),
        botId: bot!.id,
        createdAt: new Date(),
      })
      .run();
    console.log("✓ created status page /status/taskflow");
  }

  // 7. A resolved sample incident (10 days ago)
  const existingIncident = db
    .select()
    .from(incidents)
    .where(eq(incidents.workspaceId, ws.id))
    .get();
  if (!existingIncident) {
    const incId = newId("inc");
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const resolved = new Date(tenDaysAgo.getTime() + 2 * 60 * 60 * 1000);
    db.insert(incidents)
      .values({
        id: incId,
        workspaceId: ws.id,
        monitorId: healthMonitorId,
        title: "Elevated error rates on web app",
        kind: "auto",
        status: "resolved",
        createdAt: tenDaysAgo,
        resolvedAt: resolved,
      })
      .run();
    db.insert(incidentUpdates)
      .values([
        {
          incidentId: incId,
          message: "We're investigating elevated 5xx error rates on the web app.",
          createdAt: tenDaysAgo,
        },
        {
          incidentId: incId,
          message: "A fix has been deployed. Error rates are back to normal — monitoring.",
          createdAt: resolved,
        },
      ])
      .run();
    console.log("✓ created sample resolved incident");
  }

  console.log("\nSeed complete. Log in with demo@beacon.app / demo1234");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
