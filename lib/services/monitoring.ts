// Runs a single uptime check and applies the state transition:
// records the check, updates the monitor, opens/resolves incidents,
// and publishes notifications. The transition rules themselves are
// pure logic in domain/monitor-transitions.
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { monitors, checks, incidents } from "@/lib/db/schema";
import { newId } from "@/lib/domain/ids";
import { nextMonitorState } from "@/lib/domain/monitor-transitions";
import { safeFetch } from "@/lib/gateways/safe-fetch";
import { createAlert, emailWorkspaceOwner } from "./notifications";
import { FAIL_THRESHOLD, appUrl } from "@/lib/config";

const CHECK_TIMEOUT_MS = 15_000;
const USER_AGENT = "BeaconMonitor/1.0 (+https://usebeacon.app)";

export type Monitor = typeof monitors.$inferSelect;

export async function checkMonitor(m: Monitor): Promise<void> {
  const startedAt = Date.now();
  let ok = false;
  let httpStatus: number | null = null;
  let error: string | null = null;

  try {
    const res = await safeFetch(m.url, {
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      headers: { "user-agent": USER_AGENT },
      cache: "no-store",
    });
    httpStatus = res.status;
    ok = res.status < 400;
    if (!ok) error = `HTTP ${res.status}`;
    // Drain body so the connection can be reused/closed cleanly.
    await res.arrayBuffer().catch(() => undefined);
  } catch (err) {
    error = err instanceof Error ? (err.name === "TimeoutError" ? "Timeout" : err.message) : "Request failed";
  }
  const responseMs = Date.now() - startedAt;

  db.insert(checks)
    .values({
      monitorId: m.id,
      ok,
      httpStatus,
      responseMs,
      error,
      checkedAt: new Date(),
    })
    .run();

  const next = nextMonitorState(m, ok, FAIL_THRESHOLD);

  db.update(monitors)
    .set({
      failCount: next.failCount,
      status: next.status,
      lastCheckedAt: new Date(),
      lastResponseMs: responseMs,
    })
    .where(eq(monitors.id, m.id))
    .run();

  if (next.wentDown) {
    const existing = db
      .select()
      .from(incidents)
      .where(
        and(
          eq(incidents.monitorId, m.id),
          eq(incidents.status, "open"),
          eq(incidents.kind, "auto"),
        ),
      )
      .get();
    let incidentId = existing?.id ?? null;
    if (!existing) {
      incidentId = newId("inc");
      db.insert(incidents)
        .values({
          id: incidentId,
          workspaceId: m.workspaceId,
          monitorId: m.id,
          title: `${m.name} is down`,
          kind: "auto",
          status: "open",
          createdAt: new Date(),
        })
        .run();
    }
    const message = `${m.name} (${m.url}) is DOWN — ${error ?? "check failed"}`;
    createAlert({
      workspaceId: m.workspaceId,
      monitorId: m.id,
      incidentId,
      type: "down",
      message,
    });
    void emailWorkspaceOwner(
      m.workspaceId,
      `🔴 ${m.name} is down`,
      `${message}\n\nDashboard: ${appUrl()}/dashboard/monitors`,
    );
  }

  if (next.recovered) {
    db.update(incidents)
      .set({ status: "resolved", resolvedAt: new Date() })
      .where(
        and(
          eq(incidents.monitorId, m.id),
          eq(incidents.status, "open"),
          eq(incidents.kind, "auto"),
        ),
      )
      .run();
    const message = `${m.name} (${m.url}) has recovered`;
    createAlert({
      workspaceId: m.workspaceId,
      monitorId: m.id,
      type: "recovered",
      message,
    });
    void emailWorkspaceOwner(
      m.workspaceId,
      `🟢 ${m.name} recovered`,
      `${message}\n\nDashboard: ${appUrl()}/dashboard/monitors`,
    );
  }
}
