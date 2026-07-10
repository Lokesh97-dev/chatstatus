// Alert fan-out: writes the in-app alert and emails the workspace owner.
// Monitoring (and future features) publish here; delivery channels are
// gateway details this module owns. Add Slack/webhooks by extending this
// file — publishers don't change.
import { db } from "@/lib/db";
import { alerts, workspaces, user } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { APP_NAME, appUrl } from "@/lib/config";
import { emailEnabled, sendEmail } from "@/lib/gateways/mailer";

export { emailEnabled };

export function createAlert(input: {
  workspaceId: string;
  monitorId?: string | null;
  incidentId?: string | null;
  type: "down" | "recovered";
  message: string;
}): void {
  db.insert(alerts)
    .values({
      workspaceId: input.workspaceId,
      monitorId: input.monitorId ?? null,
      incidentId: input.incidentId ?? null,
      type: input.type,
      message: input.message,
      createdAt: new Date(),
    })
    .run();
}

/** Email the workspace owner. No-op (logged) when SMTP is not configured. */
export async function emailWorkspaceOwner(
  workspaceId: string,
  subject: string,
  body: string,
): Promise<void> {
  const row = db
    .select({ email: user.email })
    .from(workspaces)
    .innerJoin(user, eq(user.id, workspaces.ownerId))
    .where(eq(workspaces.id, workspaceId))
    .get();
  if (!row) return;

  if (!emailEnabled()) {
    console.log(`[alerts] SMTP not configured — would email ${row.email}: ${subject}`);
    return;
  }
  try {
    await sendEmail(row.email, subject, `${body}\n\n— ${APP_NAME} (${appUrl()})`);
  } catch (err) {
    console.error("[alerts] email send failed:", err);
  }
}
