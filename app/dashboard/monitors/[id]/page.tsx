import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { monitors } from "@/lib/db/schema";
import { dailyUptime, overallUptimePct, recentChecks } from "@/lib/services/uptime";
import { UptimeBars } from "@/components/uptime-bars";
import { Card, CardBody, CardHeader, PageTitle, StatusDot, Badge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function MonitorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { workspace } = await requireWorkspace();
  const m = db.select().from(monitors).where(eq(monitors.id, id)).get();
  if (!m || m.workspaceId !== workspace.id) notFound();

  const days = dailyUptime(m.id, 90);
  const uptime90 = overallUptimePct(m.id, 90);
  const uptime24h = overallUptimePct(m.id, 1);
  const checks = recentChecks(m.id, 40);

  return (
    <div>
      <PageTitle
        title={m.name}
        subtitle={m.url}
        action={
          <span className="flex items-center gap-2 text-sm">
            <StatusDot status={m.status} />
            <span className="font-medium capitalize">{m.status}</span>
          </span>
        }
      />

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Uptime (90 days)", value: uptime90 === null ? "—" : uptime90.toFixed(2) + "%" },
          { label: "Uptime (24 h)", value: uptime24h === null ? "—" : uptime24h.toFixed(2) + "%" },
          { label: "Last response", value: m.lastResponseMs != null ? m.lastResponseMs + " ms" : "—" },
        ].map((s) => (
          <Card key={s.label}>
            <CardBody>
              <p className="text-xs font-medium text-gray-500">{s.label}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">{s.value}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader title="Last 90 days" subtitle="Daily uptime — hover a bar for details" />
        <CardBody>
          <UptimeBars days={days} />
          <div className="mt-2 flex justify-between text-[11px] text-gray-400">
            <span>{days[0]?.date}</span>
            <span>today</span>
          </div>
        </CardBody>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Recent checks" />
        <CardBody className="!p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                <th className="px-5 py-2 font-medium">Time</th>
                <th className="px-5 py-2 font-medium">Result</th>
                <th className="px-5 py-2 font-medium">HTTP</th>
                <th className="px-5 py-2 font-medium">Response</th>
                <th className="px-5 py-2 font-medium">Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {checks.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-2 text-gray-600">{c.checkedAt.toLocaleString()}</td>
                  <td className="px-5 py-2">
                    <Badge color={c.ok ? "green" : "red"}>{c.ok ? "UP" : "DOWN"}</Badge>
                  </td>
                  <td className="px-5 py-2 text-gray-600">{c.httpStatus ?? "—"}</td>
                  <td className="px-5 py-2 text-gray-600">
                    {c.responseMs != null ? c.responseMs + " ms" : "—"}
                  </td>
                  <td className="px-5 py-2 text-xs text-gray-400">{c.error ?? ""}</td>
                </tr>
              ))}
              {checks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-sm text-gray-400">
                    No checks recorded yet — the first one runs within 30 seconds.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  );
}
