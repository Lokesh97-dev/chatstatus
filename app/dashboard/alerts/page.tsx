import { desc, eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { alerts } from "@/lib/db/schema";
import { emailEnabled } from "@/lib/services/notifications";
import { markAlertsRead } from "@/lib/actions";
import { Card, CardBody, PageTitle, Badge, Button, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AlertsPage() {
  const { workspace } = await requireWorkspace();
  const rows = db
    .select()
    .from(alerts)
    .where(eq(alerts.workspaceId, workspace.id))
    .orderBy(desc(alerts.createdAt))
    .limit(100)
    .all();

  return (
    <div>
      <PageTitle
        title="Alerts"
        subtitle={
          emailEnabled()
            ? "Email alerts are enabled — you'll also get these by email."
            : "In-app alerts only. Configure SMTP_* in .env to also receive emails."
        }
        action={
          rows.some((r) => !r.read) ? (
            <form action={markAlertsRead}>
              <Button variant="secondary">Mark all read</Button>
            </form>
          ) : undefined
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No alerts yet" hint="Downtime and recovery notifications will appear here." />
      ) : (
        <Card>
          <CardBody className="divide-y divide-gray-100 !p-0">
            {rows.map((a) => (
              <div
                key={a.id}
                className={`flex items-start gap-3 px-5 py-3.5 ${a.read ? "" : "bg-brand-50/40"}`}
              >
                <Badge color={a.type === "down" ? "red" : "green"}>
                  {a.type === "down" ? "DOWN" : "RECOVERED"}
                </Badge>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-gray-800">{a.message}</p>
                  <p className="mt-0.5 text-[11px] text-gray-400">
                    {a.createdAt.toLocaleString()}
                  </p>
                </div>
                {!a.read ? <span className="mt-1 h-2 w-2 rounded-full bg-brand-500" /> : null}
              </div>
            ))}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
