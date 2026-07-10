import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { workspaces } from "@/lib/db/schema";
import { newId } from "@/lib/domain/ids";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export type Workspace = typeof workspaces.$inferSelect;

export function getWorkspaceForUser(userId: string, userName?: string): Workspace {
  const existing = db
    .select()
    .from(workspaces)
    .where(eq(workspaces.ownerId, userId))
    .get();
  if (existing) return existing;
  const ws: typeof workspaces.$inferInsert = {
    id: newId("ws"),
    name: userName ? `${userName}'s workspace` : "My workspace",
    ownerId: userId,
    plan: "free",
    createdAt: new Date(),
  };
  db.insert(workspaces).values(ws).run();
  return db.select().from(workspaces).where(eq(workspaces.id, ws.id)).get()!;
}

/** For dashboard pages/actions: returns session + workspace or redirects to /login. */
export async function requireWorkspace() {
  const session = await getSession();
  if (!session) redirect("/login");
  const workspace = getWorkspaceForUser(session.user.id, session.user.name);
  return { session, workspace };
}
