import { and, eq } from "drizzle-orm";
import { db, sqlite } from "@/lib/db";
import { usage } from "@/lib/db/schema";
import { plan } from "@/lib/config";
import type { Workspace } from "./workspace";

export function currentMonth(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getMonthlyMessages(workspaceId: string): number {
  const row = db
    .select()
    .from(usage)
    .where(and(eq(usage.workspaceId, workspaceId), eq(usage.month, currentMonth())))
    .get();
  return row?.messages ?? 0;
}

export function incrementMessages(workspaceId: string): void {
  sqlite
    .prepare(
      `INSERT INTO usage (workspace_id, month, messages) VALUES (?, ?, 1)
       ON CONFLICT (workspace_id, month) DO UPDATE SET messages = messages + 1`,
    )
    .run(workspaceId, currentMonth());
}

export function messageQuota(workspace: Workspace): {
  used: number;
  limit: number;
  allowed: boolean;
} {
  const used = getMonthlyMessages(workspace.id);
  const limit = plan(workspace.plan).messagesPerMonth;
  return { used, limit, allowed: used < limit };
}

export function getMonthlyReplies(workspaceId: string): number {
  const row = db
    .select()
    .from(usage)
    .where(and(eq(usage.workspaceId, workspaceId), eq(usage.month, currentMonth())))
    .get();
  return row?.replies ?? 0;
}

export function incrementReplies(workspaceId: string): void {
  sqlite
    .prepare(
      `INSERT INTO usage (workspace_id, month, replies) VALUES (?, ?, 1)
       ON CONFLICT (workspace_id, month) DO UPDATE SET replies = replies + 1`,
    )
    .run(workspaceId, currentMonth());
}

export function replyQuota(workspace: Workspace): {
  used: number;
  limit: number;
  allowed: boolean;
} {
  const used = getMonthlyReplies(workspace.id);
  const limit = plan(workspace.plan).reviewRepliesPerMonth;
  return { used, limit, allowed: used < limit };
}
