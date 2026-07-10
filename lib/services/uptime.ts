// Uptime read models: status lines for the chatbot, per-day uptime for
// status pages and dashboards, recent-check listings. Read-only.
import { and, eq, sql } from "drizzle-orm";
import { db, sqlite } from "@/lib/db";
import { monitors, checks } from "@/lib/db/schema";
import type { MonitorStatusLine } from "@/lib/domain/prompt";

export function workspaceStatusLines(workspaceId: string): MonitorStatusLine[] {
  return db
    .select({ name: monitors.name, url: monitors.url, status: monitors.status })
    .from(monitors)
    .where(and(eq(monitors.workspaceId, workspaceId), eq(monitors.active, true)))
    .all();
}

export interface DayUptime {
  date: string; // YYYY-MM-DD
  uptimePct: number | null; // null = no data
}

/** Per-day uptime percentages for the last `days` days (oldest first). */
export function dailyUptime(monitorId: string, days = 90): DayUptime[] {
  const rows = sqlite
    .prepare(
      `SELECT date(checked_at / 1000, 'unixepoch') AS day,
              AVG(CASE WHEN ok THEN 1.0 ELSE 0.0 END) * 100 AS pct
         FROM checks
        WHERE monitor_id = ? AND checked_at >= ?
        GROUP BY day`,
    )
    .all(monitorId, Date.now() - days * 24 * 60 * 60 * 1000) as {
    day: string;
    pct: number;
  }[];
  const byDay = new Map(rows.map((r) => [r.day, r.pct]));

  const out: DayUptime[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const pct = byDay.get(key);
    out.push({ date: key, uptimePct: pct === undefined ? null : pct });
  }
  return out;
}

export function overallUptimePct(monitorId: string, days = 90): number | null {
  const row = sqlite
    .prepare(
      `SELECT AVG(CASE WHEN ok THEN 1.0 ELSE 0.0 END) * 100 AS pct, COUNT(*) AS n
         FROM checks WHERE monitor_id = ? AND checked_at >= ?`,
    )
    .get(monitorId, Date.now() - days * 24 * 60 * 60 * 1000) as {
    pct: number | null;
    n: number;
  };
  return row.n > 0 ? row.pct : null;
}

export function recentChecks(monitorId: string, limit = 50) {
  return db
    .select()
    .from(checks)
    .where(eq(checks.monitorId, monitorId))
    .orderBy(sql`${checks.checkedAt} DESC`)
    .limit(limit)
    .all();
}
