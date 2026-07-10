import { desc, eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { incidents, incidentUpdates, monitors } from "@/lib/db/schema";
import { createIncident, addIncidentUpdate, resolveIncident } from "@/lib/actions";
import {
  Card,
  CardBody,
  CardHeader,
  PageTitle,
  Button,
  Input,
  Label,
  Select,
  Badge,
  EmptyState,
  ErrorBanner,
} from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function IncidentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { error } = await searchParams;

  const rows = db
    .select()
    .from(incidents)
    .where(eq(incidents.workspaceId, workspace.id))
    .orderBy(desc(incidents.createdAt))
    .limit(50)
    .all();
  const monitorRows = db
    .select()
    .from(monitors)
    .where(eq(monitors.workspaceId, workspace.id))
    .all();
  const monitorName = new Map(monitorRows.map((m) => [m.id, m.name]));

  const updatesByIncident = new Map<string, (typeof incidentUpdates.$inferSelect)[]>();
  for (const inc of rows) {
    updatesByIncident.set(
      inc.id,
      db
        .select()
        .from(incidentUpdates)
        .where(eq(incidentUpdates.incidentId, inc.id))
        .orderBy(desc(incidentUpdates.createdAt))
        .all(),
    );
  }

  return (
    <div>
      <PageTitle
        title="Incidents"
        subtitle="Auto-created when monitors go down; post manual updates for your status page"
      />
      <div className="space-y-4">
        <ErrorBanner message={error} />

        <Card>
          <CardHeader
            title="Report an incident"
            subtitle="Manual incidents show on your status page until resolved"
          />
          <CardBody>
            <form action={createIncident} className="grid gap-3 sm:grid-cols-[1.2fr_1fr_auto]">
              <div>
                <Label>Title</Label>
                <Input name="title" placeholder="Elevated error rates on API" required />
              </div>
              <div>
                <Label>Affected monitor (optional)</Label>
                <Select name="monitorId" defaultValue="">
                  <option value="">General</option>
                  {monitorRows.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end">
                <Button>Open incident</Button>
              </div>
              <div className="sm:col-span-3">
                <Label>First update (optional)</Label>
                <Input name="message" placeholder="We're investigating elevated error rates…" />
              </div>
            </form>
          </CardBody>
        </Card>

        {rows.length === 0 ? (
          <EmptyState title="No incidents" hint="When a monitor fails twice in a row, an incident opens here automatically." />
        ) : (
          rows.map((inc) => (
            <Card key={inc.id}>
              <CardBody>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Badge color={inc.status === "open" ? "red" : "green"}>
                      {inc.status === "open" ? "OPEN" : "RESOLVED"}
                    </Badge>
                    <p className="text-sm font-semibold text-gray-900">{inc.title}</p>
                    <Badge>{inc.kind === "auto" ? "auto-detected" : "manual"}</Badge>
                    {inc.monitorId ? <Badge>{monitorName.get(inc.monitorId) ?? "monitor"}</Badge> : null}
                  </div>
                  <p className="text-xs text-gray-400">
                    {inc.createdAt.toLocaleString()}
                    {inc.resolvedAt ? ` → ${inc.resolvedAt.toLocaleString()}` : ""}
                  </p>
                </div>

                <div className="mt-3 space-y-2">
                  {(updatesByIncident.get(inc.id) ?? []).map((u) => (
                    <div key={u.id} className="rounded-lg bg-gray-50 px-3 py-2">
                      <p className="text-sm text-gray-700">{u.message}</p>
                      <p className="mt-0.5 text-[11px] text-gray-400">
                        {u.createdAt.toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <form action={addIncidentUpdate} className="flex flex-1 items-end gap-2">
                    <input type="hidden" name="incidentId" value={inc.id} />
                    <div className="flex-1">
                      <Label>Post an update</Label>
                      <Input name="message" placeholder="Fix deployed, monitoring…" required />
                    </div>
                    <Button variant="secondary">Post</Button>
                  </form>
                  {inc.status === "open" ? (
                    <form action={resolveIncident}>
                      <input type="hidden" name="incidentId" value={inc.id} />
                      <Button variant="secondary">Mark resolved</Button>
                    </form>
                  ) : null}
                </div>
              </CardBody>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
