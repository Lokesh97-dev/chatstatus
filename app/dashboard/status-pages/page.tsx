import { desc, eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { statusPages, monitors, bots } from "@/lib/db/schema";
import { appUrl, plan } from "@/lib/config";
import { createStatusPage, deleteStatusPage, updateStatusPage } from "@/lib/actions";
import { CopyButton } from "@/components/copy-button";
import {
  Card,
  CardBody,
  CardHeader,
  PageTitle,
  Button,
  Input,
  Label,
  Select,
  EmptyState,
  ErrorBanner,
} from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function StatusPagesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { error } = await searchParams;
  const p = plan(workspace.plan);

  const pages = db
    .select()
    .from(statusPages)
    .where(eq(statusPages.workspaceId, workspace.id))
    .orderBy(desc(statusPages.createdAt))
    .all();
  const monitorRows = db
    .select()
    .from(monitors)
    .where(eq(monitors.workspaceId, workspace.id))
    .all();
  const botRows = db.select().from(bots).where(eq(bots.workspaceId, workspace.id)).all();

  return (
    <div>
      <PageTitle
        title="Status pages"
        subtitle={`Public pages your customers can check during incidents · ${pages.length} of ${p.statusPages === 100 ? "unlimited" : p.statusPages}`}
      />
      <div className="space-y-4">
        <ErrorBanner message={error} />

        <Card>
          <CardHeader
            title="Create a status page"
            subtitle="Pick a slug — the page goes live immediately at /status/<slug>"
          />
          <CardBody>
            <form action={createStatusPage} className="grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Title</Label>
                  <Input name="title" placeholder="Taskflow Status" required />
                </div>
                <div>
                  <Label>Slug</Label>
                  <Input
                    name="slug"
                    placeholder="taskflow"
                    required
                    pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]"
                  />
                </div>
              </div>
              <div>
                <Label>Description (optional)</Label>
                <Input name="description" placeholder="Live status for Taskflow services" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Monitors to display</Label>
                  <div className="space-y-1.5 rounded-lg border border-gray-200 p-3">
                    {monitorRows.length === 0 ? (
                      <p className="text-xs text-gray-400">
                        No monitors yet — add some first, then edit this page.
                      </p>
                    ) : (
                      monitorRows.map((m) => (
                        <label key={m.id} className="flex items-center gap-2 text-sm text-gray-700">
                          <input type="checkbox" name="monitorIds" value={m.id} defaultChecked />
                          {m.name}
                        </label>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <Label>Chat assistant on the page (optional)</Label>
                  <Select name="botId" defaultValue="">
                    <option value="">None</option>
                    {botRows.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <Button>Create status page</Button>
              </div>
            </form>
          </CardBody>
        </Card>

        {pages.length === 0 ? (
          <EmptyState
            title="No status pages yet"
            hint="A public status page builds trust — and during outages it deflects the 'is it down?' support flood."
          />
        ) : (
          pages.map((page) => {
            const url = `${appUrl()}/status/${page.slug}`;
            const selected = new Set<string>(JSON.parse(page.monitorIds) as string[]);
            return (
              <Card key={page.id}>
                <CardHeader
                  title={page.title}
                  subtitle={url}
                  action={
                    <div className="flex items-center gap-2">
                      <CopyButton text={url} />
                      <a
                        href={`/status/${page.slug}`}
                        target="_blank"
                        className="text-sm font-medium text-brand-600 hover:underline"
                      >
                        View →
                      </a>
                    </div>
                  }
                />
                <CardBody>
                  <form action={updateStatusPage} className="grid gap-3">
                    <input type="hidden" name="statusPageId" value={page.id} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Title</Label>
                        <Input name="title" defaultValue={page.title} />
                      </div>
                      <div>
                        <Label>Description</Label>
                        <Input name="description" defaultValue={page.description ?? ""} />
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Monitors shown</Label>
                        <div className="space-y-1.5 rounded-lg border border-gray-200 p-3">
                          {monitorRows.map((m) => (
                            <label
                              key={m.id}
                              className="flex items-center gap-2 text-sm text-gray-700"
                            >
                              <input
                                type="checkbox"
                                name="monitorIds"
                                value={m.id}
                                defaultChecked={selected.has(m.id)}
                              />
                              {m.name}
                            </label>
                          ))}
                        </div>
                      </div>
                      <div>
                        <Label>Chat assistant</Label>
                        <Select name="botId" defaultValue={page.botId ?? ""}>
                          <option value="">None</option>
                          {botRows.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary">Save changes</Button>
                    </div>
                  </form>
                  <form action={deleteStatusPage} className="mt-3 border-t border-gray-100 pt-3">
                    <input type="hidden" name="statusPageId" value={page.id} />
                    <Button variant="danger">Delete page</Button>
                  </form>
                </CardBody>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
