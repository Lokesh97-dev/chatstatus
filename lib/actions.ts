"use server";

import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import {
  bots,
  sources,
  monitors,
  statusPages,
  incidents,
  incidentUpdates,
  alerts,
  workspaces,
} from "./db/schema";
import { newId } from "./domain/ids";
import { plan, type PlanId, PLANS } from "./config";
import { requireWorkspace } from "./services/workspace";
import { runCrawl, refreshCrawlSource, addPastedTextSource } from "./services/ingestion";
import { deleteSourceChunks, deleteBotChunks } from "./services/retrieval";
import { stripeEnabled } from "./gateways/stripe";
import { checkMonitor } from "./services/monitoring";

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

function refresh() {
  revalidatePath("/dashboard", "layout");
}

// ---------------- Bots ----------------

export async function createBot(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const p = plan(workspace.plan);
  const name = String(formData.get("name") || "").trim();
  const siteUrl = String(formData.get("siteUrl") || "").trim();

  if (!name) fail("/dashboard/bots", "Bot name is required");
  const botCount = db
    .select({ n: count() })
    .from(bots)
    .where(eq(bots.workspaceId, workspace.id))
    .get()!.n;
  if (botCount >= p.bots)
    fail("/dashboard/bots", `Your ${p.name} plan allows ${p.bots} bot(s). Upgrade to add more.`);

  const botId = newId("bot");
  db.insert(bots)
    .values({
      id: botId,
      workspaceId: workspace.id,
      name,
      siteUrl: siteUrl || null,
      color: "#079257",
      createdAt: new Date(),
    })
    .run();

  if (siteUrl) {
    await runCrawl(botId, siteUrl, p.pagesPerBot);
  }
  refresh();
  redirect(`/dashboard/bots/${botId}`);
}

async function ownedBot(botId: string) {
  const { workspace } = await requireWorkspace();
  const bot = db.select().from(bots).where(eq(bots.id, botId)).get();
  if (!bot || bot.workspaceId !== workspace.id) redirect("/dashboard/bots");
  return { workspace, bot };
}

export async function addCrawlSource(formData: FormData) {
  const botId = String(formData.get("botId"));
  const url = String(formData.get("url") || "").trim();
  const { workspace, bot } = await ownedBot(botId);
  if (!url) fail(`/dashboard/bots/${botId}`, "URL is required");
  await runCrawl(bot.id, url, plan(workspace.plan).pagesPerBot);
  refresh();
  redirect(`/dashboard/bots/${botId}`);
}

export async function addTextSource(formData: FormData) {
  const botId = String(formData.get("botId"));
  const title = String(formData.get("title") || "").trim();
  const content = String(formData.get("content") || "").trim();
  const { bot } = await ownedBot(botId);
  if (!title || !content) fail(`/dashboard/bots/${botId}`, "Title and content are required");

  addPastedTextSource(bot, title, content);
  refresh();
  redirect(`/dashboard/bots/${botId}`);
}

export async function recrawlSource(formData: FormData) {
  const sourceId = String(formData.get("sourceId"));
  const src = db.select().from(sources).where(eq(sources.id, sourceId)).get();
  if (!src || src.type !== "crawl" || !src.url) redirect("/dashboard/bots");
  const { workspace, bot } = await ownedBot(src.botId);
  await refreshCrawlSource(
    { id: src.id, botId: bot.id, url: src.url },
    plan(workspace.plan).pagesPerBot,
  );
  refresh();
  redirect(`/dashboard/bots/${bot.id}`);
}

export async function deleteSource(formData: FormData) {
  const sourceId = String(formData.get("sourceId"));
  const src = db.select().from(sources).where(eq(sources.id, sourceId)).get();
  if (!src) redirect("/dashboard/bots");
  const { bot } = await ownedBot(src.botId);
  deleteSourceChunks(sourceId);
  db.delete(sources).where(eq(sources.id, sourceId)).run();
  refresh();
  redirect(`/dashboard/bots/${bot.id}`);
}

export async function updateBotSettings(formData: FormData) {
  const botId = String(formData.get("botId"));
  const { bot } = await ownedBot(botId);
  const name = String(formData.get("name") || "").trim() || bot.name;
  const color = String(formData.get("color") || "").trim() || bot.color;
  const welcomeMessage =
    String(formData.get("welcomeMessage") || "").trim() || bot.welcomeMessage;
  const siteUrl = String(formData.get("siteUrl") || "").trim() || null;
  db.update(bots)
    .set({ name, color, welcomeMessage, siteUrl })
    .where(eq(bots.id, botId))
    .run();
  refresh();
  redirect(`/dashboard/bots/${botId}`);
}

export async function deleteBot(formData: FormData) {
  const botId = String(formData.get("botId"));
  await ownedBot(botId);
  deleteBotChunks(botId);
  db.delete(bots).where(eq(bots.id, botId)).run();
  refresh();
  redirect("/dashboard/bots");
}

// ---------------- Monitors ----------------

export async function createMonitor(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const p = plan(workspace.plan);
  const name = String(formData.get("name") || "").trim();
  let url = String(formData.get("url") || "").trim();
  const intervalSec = Math.max(
    p.minIntervalSec,
    Number(formData.get("intervalSec") || 300),
  );

  if (!name || !url) fail("/dashboard/monitors", "Name and URL are required");
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    new URL(url);
  } catch {
    fail("/dashboard/monitors", "That URL is not valid");
  }

  const n = db
    .select({ n: count() })
    .from(monitors)
    .where(eq(monitors.workspaceId, workspace.id))
    .get()!.n;
  if (n >= p.monitors)
    fail(
      "/dashboard/monitors",
      `Your ${p.name} plan allows ${p.monitors} monitors. Upgrade to add more.`,
    );

  const id = newId("mon");
  db.insert(monitors)
    .values({
      id,
      workspaceId: workspace.id,
      name,
      url,
      intervalSec,
      createdAt: new Date(),
    })
    .run();

  // Run the first check immediately so the dashboard shows a real status.
  const m = db.select().from(monitors).where(eq(monitors.id, id)).get()!;
  await checkMonitor(m).catch(() => undefined);
  refresh();
  redirect("/dashboard/monitors");
}

async function ownedMonitor(monitorId: string) {
  const { workspace } = await requireWorkspace();
  const m = db.select().from(monitors).where(eq(monitors.id, monitorId)).get();
  if (!m || m.workspaceId !== workspace.id) redirect("/dashboard/monitors");
  return { workspace, monitor: m };
}

export async function toggleMonitor(formData: FormData) {
  const { monitor } = await ownedMonitor(String(formData.get("monitorId")));
  db.update(monitors)
    .set({ active: !monitor.active, status: monitor.active ? "pending" : monitor.status })
    .where(eq(monitors.id, monitor.id))
    .run();
  refresh();
}

export async function deleteMonitor(formData: FormData) {
  const { monitor } = await ownedMonitor(String(formData.get("monitorId")));
  db.delete(monitors).where(eq(monitors.id, monitor.id)).run();
  refresh();
  redirect("/dashboard/monitors");
}

// ---------------- Status pages ----------------

export async function createStatusPage(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const p = plan(workspace.plan);
  const slug = String(formData.get("slug") || "")
    .trim()
    .toLowerCase();
  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  const monitorIds = formData.getAll("monitorIds").map(String);
  const botId = String(formData.get("botId") || "") || null;

  if (!title) fail("/dashboard/status-pages", "Title is required");
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug))
    fail(
      "/dashboard/status-pages",
      "Slug must be 3-40 chars: lowercase letters, numbers, hyphens",
    );

  const n = db
    .select({ n: count() })
    .from(statusPages)
    .where(eq(statusPages.workspaceId, workspace.id))
    .get()!.n;
  if (n >= p.statusPages)
    fail(
      "/dashboard/status-pages",
      `Your ${p.name} plan allows ${p.statusPages} status page(s). Upgrade for more.`,
    );
  if (db.select().from(statusPages).where(eq(statusPages.slug, slug)).get())
    fail("/dashboard/status-pages", "That slug is already taken");

  db.insert(statusPages)
    .values({
      id: newId("sp"),
      workspaceId: workspace.id,
      slug,
      title,
      description,
      monitorIds: JSON.stringify(monitorIds),
      botId,
      createdAt: new Date(),
    })
    .run();
  refresh();
  redirect("/dashboard/status-pages");
}

export async function updateStatusPage(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const id = String(formData.get("statusPageId"));
  const page = db.select().from(statusPages).where(eq(statusPages.id, id)).get();
  if (!page || page.workspaceId !== workspace.id) redirect("/dashboard/status-pages");
  const title = String(formData.get("title") || "").trim() || page.title;
  const description = String(formData.get("description") || "").trim() || null;
  const monitorIds = formData.getAll("monitorIds").map(String);
  const botId = String(formData.get("botId") || "") || null;
  db.update(statusPages)
    .set({ title, description, monitorIds: JSON.stringify(monitorIds), botId })
    .where(eq(statusPages.id, id))
    .run();
  refresh();
  redirect("/dashboard/status-pages");
}

export async function deleteStatusPage(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const id = String(formData.get("statusPageId"));
  const page = db.select().from(statusPages).where(eq(statusPages.id, id)).get();
  if (page && page.workspaceId === workspace.id) {
    db.delete(statusPages).where(eq(statusPages.id, id)).run();
  }
  refresh();
  redirect("/dashboard/status-pages");
}

// ---------------- Incidents ----------------

export async function createIncident(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const title = String(formData.get("title") || "").trim();
  const message = String(formData.get("message") || "").trim();
  const monitorId = String(formData.get("monitorId") || "") || null;
  if (!title) fail("/dashboard/incidents", "Incident title is required");

  const id = newId("inc");
  db.insert(incidents)
    .values({
      id,
      workspaceId: workspace.id,
      monitorId,
      title,
      kind: "manual",
      status: "open",
      createdAt: new Date(),
    })
    .run();
  if (message) {
    db.insert(incidentUpdates)
      .values({ incidentId: id, message, createdAt: new Date() })
      .run();
  }
  refresh();
  redirect("/dashboard/incidents");
}

export async function addIncidentUpdate(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const incidentId = String(formData.get("incidentId"));
  const message = String(formData.get("message") || "").trim();
  const inc = db.select().from(incidents).where(eq(incidents.id, incidentId)).get();
  if (!inc || inc.workspaceId !== workspace.id) redirect("/dashboard/incidents");
  if (message) {
    db.insert(incidentUpdates)
      .values({ incidentId, message, createdAt: new Date() })
      .run();
  }
  refresh();
  redirect("/dashboard/incidents");
}

export async function resolveIncident(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const incidentId = String(formData.get("incidentId"));
  const inc = db.select().from(incidents).where(eq(incidents.id, incidentId)).get();
  if (inc && inc.workspaceId === workspace.id) {
    db.update(incidents)
      .set({ status: "resolved", resolvedAt: new Date() })
      .where(eq(incidents.id, incidentId))
      .run();
  }
  refresh();
  redirect("/dashboard/incidents");
}

// ---------------- Alerts / settings / billing ----------------

export async function markAlertsRead() {
  const { workspace } = await requireWorkspace();
  db.update(alerts)
    .set({ read: true })
    .where(and(eq(alerts.workspaceId, workspace.id), eq(alerts.read, false)))
    .run();
  refresh();
}

export async function renameWorkspace(formData: FormData) {
  const { workspace } = await requireWorkspace();
  const name = String(formData.get("name") || "").trim();
  if (name) {
    db.update(workspaces).set({ name }).where(eq(workspaces.id, workspace.id)).run();
  }
  refresh();
  redirect("/dashboard/settings");
}

/** Dev/demo helper: switch plans directly when Stripe is not configured. */
export async function simulateSetPlan(formData: FormData) {
  if (stripeEnabled()) redirect("/dashboard/billing");
  const { workspace } = await requireWorkspace();
  const target = String(formData.get("plan")) as PlanId;
  if (!PLANS[target]) redirect("/dashboard/billing");
  db.update(workspaces)
    .set({ plan: target })
    .where(eq(workspaces.id, workspace.id))
    .run();
  refresh();
  redirect("/dashboard/billing");
}
