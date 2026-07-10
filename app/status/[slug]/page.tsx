import { notFound } from "next/navigation";
import Script from "next/script";
import { and, desc, eq, gt, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { statusPages, monitors, incidents, incidentUpdates, workspaces } from "@/lib/db/schema";
import { dailyUptime, overallUptimePct } from "@/lib/services/uptime";
import { plan, APP_NAME } from "@/lib/config";
import { UptimeBars } from "@/components/uptime-bars";
import { StatusDot, Badge } from "@/components/ui";
import { BeaconMark } from "@/components/brand";

export const dynamic = "force-dynamic";

export default async function PublicStatusPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = db.select().from(statusPages).where(eq(statusPages.slug, slug)).get();
  if (!page) notFound();
  const ws = db.select().from(workspaces).where(eq(workspaces.id, page.workspaceId)).get();
  if (!ws) notFound();

  const ids = JSON.parse(page.monitorIds) as string[];
  const monitorRows =
    ids.length > 0 ? db.select().from(monitors).where(inArray(monitors.id, ids)).all() : [];
  const shown = monitorRows.filter((m) => m.active);

  const downCount = shown.filter((m) => m.status === "down").length;
  const overall =
    shown.length === 0
      ? { label: "No monitors configured", tone: "text-gray-600", ring: "border-gray-200", dot: "bg-gray-400" }
      : downCount === 0
        ? { label: "All systems operational", tone: "text-brand-800", ring: "border-brand-200", dot: "glow-up bg-brand-500" }
        : downCount === shown.length
          ? { label: "Major outage", tone: "text-red-700", ring: "border-red-200", dot: "glow-down animate-pulse bg-red-500" }
          : { label: "Partial outage", tone: "text-amber-800", ring: "border-amber-200", dot: "glow-down animate-pulse bg-amber-500" };

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const incidentRows = db
    .select()
    .from(incidents)
    .where(
      and(
        eq(incidents.workspaceId, ws.id),
        or(eq(incidents.status, "open"), gt(incidents.createdAt, thirtyDaysAgo)),
      ),
    )
    .orderBy(desc(incidents.createdAt))
    .limit(20)
    .all();

  const updatesFor = (incidentId: string) =>
    db
      .select()
      .from(incidentUpdates)
      .where(eq(incidentUpdates.incidentId, incidentId))
      .orderBy(desc(incidentUpdates.createdAt))
      .all();

  const showBadge = plan(ws.plan).badge;

  return (
    <div className="bg-grid-light min-h-dvh bg-gray-50">
      <div className="mx-auto max-w-3xl px-4 py-12">
        <header className="mb-8">
          <p className="kicker text-gray-400">status</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">{page.title}</h1>
          {page.description ? (
            <p className="mt-1.5 text-sm text-gray-500">{page.description}</p>
          ) : null}
        </header>

        <div
          className={`flex items-center justify-between gap-3 rounded-lg border ${overall.ring} bg-white px-5 py-4 shadow-[0_1px_2px_rgba(10,16,13,0.05)]`}
        >
          <div className="flex items-center gap-3">
            <span className={`h-3 w-3 rounded-full ${overall.dot}`} />
            <p className={`text-base font-bold tracking-tight ${overall.tone}`}>{overall.label}</p>
          </div>
          <p className="kicker hidden text-gray-400 sm:block">
            live · checked continuously
          </p>
        </div>

        <section className="mt-8 space-y-4">
          {shown.map((m) => {
            const days = dailyUptime(m.id, 90);
            const pct = overallUptimePct(m.id, 90);
            return (
              <div
                key={m.id}
                className="rounded-lg border border-gray-200 bg-white p-5 shadow-[0_1px_2px_rgba(10,16,13,0.05)]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <StatusDot status={m.status} />
                    <p className="text-sm font-semibold text-gray-900">{m.name}</p>
                  </div>
                  <p className="tabular font-mono text-xs text-gray-500">
                    {pct === null ? "collecting data…" : `${pct.toFixed(2)}% · 90d`}
                  </p>
                </div>
                <UptimeBars days={days} />
                <div className="kicker mt-2 flex justify-between !text-[9px] text-gray-300">
                  <span>90 days ago</span>
                  <span>today</span>
                </div>
              </div>
            );
          })}
        </section>

        <section className="mt-10">
          <p className="kicker mb-3 text-gray-400">incident history · 30 days</p>
          {incidentRows.length === 0 ? (
            <p className="rounded-lg border border-gray-200 bg-white px-5 py-6 text-center text-sm text-gray-400">
              No incidents in the last 30 days.
            </p>
          ) : (
            <div className="space-y-3">
              {incidentRows.map((inc) => (
                <div
                  key={inc.id}
                  className={`rounded-lg border bg-white p-5 shadow-[0_1px_2px_rgba(10,16,13,0.05)] ${
                    inc.status === "open"
                      ? "border-red-200 border-l-[3px] border-l-red-500"
                      : "border-gray-200 border-l-[3px] border-l-brand-400"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge color={inc.status === "open" ? "red" : "green"}>
                        {inc.status === "open" ? "Investigating" : "Resolved"}
                      </Badge>
                      <p className="text-sm font-semibold text-gray-900">{inc.title}</p>
                    </div>
                    <p className="font-mono text-[11px] text-gray-400">
                      {inc.createdAt.toLocaleString()}
                    </p>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {updatesFor(inc.id).map((u) => (
                      <div key={u.id} className="text-sm text-gray-600">
                        <span className="font-mono text-[11px] text-gray-400">
                          {u.createdAt.toLocaleString()} —{" "}
                        </span>
                        {u.message}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-12 flex justify-center">
          {showBadge ? (
            <a
              href="/"
              className="flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3.5 py-1.5 shadow-sm transition-colors hover:border-gray-300"
            >
              <BeaconMark size={16} />
              <span className="kicker !text-[10px] text-gray-500">
                powered by {APP_NAME.toLowerCase()}
              </span>
            </a>
          ) : null}
        </footer>
      </div>

      {page.botId ? (
        <Script src="/widget.js" data-bot={page.botId} strategy="afterInteractive" />
      ) : null}
    </div>
  );
}
