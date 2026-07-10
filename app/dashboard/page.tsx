import Link from "next/link";
import { and, count, desc, eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { bots, monitors, incidents, alerts } from "@/lib/db/schema";
import { messageQuota } from "@/lib/services/metering";
import { plan } from "@/lib/config";
import { Card, CardBody, PageTitle, StatusDot, Badge, LinkButton } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const { workspace } = await requireWorkspace();
  const p = plan(workspace.plan);

  const botCount = db.select({ n: count() }).from(bots).where(eq(bots.workspaceId, workspace.id)).get()!.n;
  const monitorRows = db.select().from(monitors).where(eq(monitors.workspaceId, workspace.id)).all();
  const openIncidents = db
    .select({ n: count() })
    .from(incidents)
    .where(and(eq(incidents.workspaceId, workspace.id), eq(incidents.status, "open")))
    .get()!.n;
  const quota = messageQuota(workspace);
  const recentAlerts = db
    .select()
    .from(alerts)
    .where(eq(alerts.workspaceId, workspace.id))
    .orderBy(desc(alerts.createdAt))
    .limit(6)
    .all();

  const up = monitorRows.filter((m) => m.status === "up").length;
  const down = monitorRows.filter((m) => m.status === "down").length;

  const stats = [
    { label: "Chatbots", value: `${botCount} / ${p.bots}`, href: "/dashboard/bots" },
    {
      label: "Monitors up",
      value: monitorRows.length ? `${up} / ${monitorRows.length}` : "—",
      href: "/dashboard/monitors",
      alert: down > 0,
    },
    {
      label: "AI messages this month",
      value: `${quota.used} / ${quota.limit}`,
      href: "/dashboard/billing",
      alert: quota.used >= quota.limit,
    },
    {
      label: "Open incidents",
      value: String(openIncidents),
      href: "/dashboard/incidents",
      alert: openIncidents > 0,
    },
  ];

  return (
    <div>
      <PageTitle
        title="Overview"
        subtitle={`Everything happening in ${workspace.name}`}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href}>
            <Card className="transition-shadow hover:shadow-md">
              <CardBody>
                <p className="text-xs font-medium text-gray-500">{s.label}</p>
                <p
                  className={`mt-1 text-2xl font-semibold tracking-tight ${s.alert ? "text-red-600" : "text-gray-900"}`}
                >
                  {s.value}
                </p>
              </CardBody>
            </Card>
          </Link>
        ))}
      </div>

      {down > 0 ? (
        <div className="mt-6 rounded-lg border border-red-200 border-l-[3px] border-l-red-500 bg-red-50 px-5 py-4">
          <p className="flex items-center gap-2.5 text-sm font-semibold text-red-700">
            <span className="glow-down inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            {down} monitor{down > 1 ? "s are" : " is"} currently down
          </p>
          <p className="mt-1 text-xs text-red-600">
            Your chatbots are automatically telling visitors about the outage and linking your
            status page.
          </p>
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardBody>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Monitors</h2>
              <LinkButton href="/dashboard/monitors" variant="secondary" className="!px-2.5 !py-1 text-xs">
                Manage
              </LinkButton>
            </div>
            <div className="mt-3 space-y-2">
              {monitorRows.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No monitors yet.{" "}
                  <Link href="/dashboard/monitors" className="text-brand-600 hover:underline">
                    Add your first →
                  </Link>
                </p>
              ) : (
                monitorRows.slice(0, 6).map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <StatusDot status={m.status} />
                      <span className="text-sm font-medium text-gray-800">{m.name}</span>
                    </div>
                    <span className="text-xs text-gray-400">
                      {m.lastResponseMs != null ? `${m.lastResponseMs} ms` : "…"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent alerts</h2>
              <LinkButton href="/dashboard/alerts" variant="secondary" className="!px-2.5 !py-1 text-xs">
                View all
              </LinkButton>
            </div>
            <div className="mt-3 space-y-2">
              {recentAlerts.length === 0 ? (
                <p className="text-sm text-gray-500">No alerts yet — that's a good thing.</p>
              ) : (
                recentAlerts.map((a) => (
                  <div key={a.id} className="flex items-start gap-2.5 rounded-lg border border-gray-100 px-3 py-2">
                    <Badge color={a.type === "down" ? "red" : "green"}>
                      {a.type === "down" ? "DOWN" : "OK"}
                    </Badge>
                    <div className="min-w-0">
                      <p className="truncate text-sm text-gray-800">{a.message}</p>
                      <p className="text-[11px] text-gray-400">
                        {a.createdAt.toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
