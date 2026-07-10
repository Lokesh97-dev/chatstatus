import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { monitors } from "@/lib/db/schema";
import { plan } from "@/lib/config";
import { overallUptimePct } from "@/lib/services/uptime";
import { createMonitor, toggleMonitor, deleteMonitor } from "@/lib/actions";
import {
  Card,
  CardBody,
  PageTitle,
  Button,
  Input,
  Label,
  Select,
  StatusDot,
  EmptyState,
  ErrorBanner,
  Badge,
} from "@/components/ui";

export const dynamic = "force-dynamic";

const INTERVALS = [
  { sec: 30, label: "30 seconds" },
  { sec: 60, label: "1 minute" },
  { sec: 300, label: "5 minutes" },
  { sec: 900, label: "15 minutes" },
];

export default async function MonitorsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { error } = await searchParams;
  const p = plan(workspace.plan);

  const rows = db
    .select()
    .from(monitors)
    .where(eq(monitors.workspaceId, workspace.id))
    .orderBy(desc(monitors.createdAt))
    .all();

  const withUptime = rows.map((m) => ({
    monitor: m,
    uptime: overallUptimePct(m.id, 90),
  }));

  return (
    <div>
      <PageTitle
        title="Uptime monitors"
        subtitle={`${rows.length} of ${p.monitors} monitors · fastest interval on ${p.name}: ${p.minIntervalSec >= 60 ? p.minIntervalSec / 60 + " min" : p.minIntervalSec + " sec"}`}
      />

      <div className="space-y-4">
        <ErrorBanner message={error} />

        <Card>
          <CardBody>
            <h2 className="text-sm font-semibold">Add a monitor</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              We'll request this URL on the interval you pick and alert you when it fails twice in
              a row.
            </p>
            <form
              action={createMonitor}
              className="mt-4 grid gap-3 sm:grid-cols-[1fr_1.4fr_auto_auto]"
            >
              <div>
                <Label>Name</Label>
                <Input name="name" placeholder="Marketing site" required maxLength={60} />
              </div>
              <div>
                <Label>URL</Label>
                <Input name="url" placeholder="https://yourproduct.com" required />
              </div>
              <div>
                <Label>Interval</Label>
                <Select name="intervalSec" defaultValue={String(Math.max(300, p.minIntervalSec))}>
                  {INTERVALS.map((i) => (
                    <option key={i.sec} value={i.sec} disabled={i.sec < p.minIntervalSec}>
                      {i.label}
                      {i.sec < p.minIntervalSec ? " (upgrade)" : ""}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end">
                <Button>Add monitor</Button>
              </div>
            </form>
          </CardBody>
        </Card>

        {rows.length === 0 ? (
          <EmptyState
            title="No monitors yet"
            hint="Add your website and API endpoints above. Checks start immediately."
          />
        ) : (
          <Card>
            <CardBody className="divide-y divide-gray-100 !p-0">
              {withUptime.map(({ monitor: m, uptime }) => (
                <div key={m.id} className="flex items-center gap-4 px-5 py-3.5">
                  <StatusDot status={m.active ? m.status : "pending"} />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/monitors/${m.id}`}
                      className="text-sm font-medium text-gray-900 hover:text-brand-600"
                    >
                      {m.name}
                    </Link>
                    <p className="truncate text-xs text-gray-400">{m.url}</p>
                  </div>
                  <div className="hidden items-center gap-2 sm:flex">
                    {!m.active ? <Badge>paused</Badge> : null}
                    <Badge color={m.status === "down" ? "red" : "gray"}>
                      {uptime === null ? "no data" : uptime.toFixed(2) + "%"}
                    </Badge>
                    <span className="w-16 text-right text-xs text-gray-400">
                      {m.lastResponseMs != null ? `${m.lastResponseMs} ms` : "—"}
                    </span>
                    <span className="w-14 text-right text-xs text-gray-400">
                      every {m.intervalSec >= 60 ? m.intervalSec / 60 + "m" : m.intervalSec + "s"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <form action={toggleMonitor}>
                      <input type="hidden" name="monitorId" value={m.id} />
                      <button className="rounded-md border border-gray-200 px-2 py-1 text-[11px] text-gray-600 hover:bg-gray-50">
                        {m.active ? "Pause" : "Resume"}
                      </button>
                    </form>
                    <form action={deleteMonitor}>
                      <input type="hidden" name="monitorId" value={m.id} />
                      <button className="rounded-md border border-red-100 px-2 py-1 text-[11px] text-red-500 hover:bg-red-50">
                        Delete
                      </button>
                    </form>
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
