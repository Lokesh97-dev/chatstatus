import Link from "next/link";
import { and, count, eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { alerts } from "@/lib/db/schema";
import { plan } from "@/lib/config";
import { googleBusinessEnabled } from "@/lib/gateways/google-business";
import { pendingReplyCount } from "@/lib/services/reviews";
import { LogoutButton } from "@/components/logout-button";
import { NavLinks, MobileNavLinks } from "@/components/nav-links";
import { BeaconMark, Wordmark } from "@/components/brand";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, workspace } = await requireWorkspace();
  const p = plan(workspace.plan);
  const unread = db
    .select({ n: count() })
    .from(alerts)
    .where(and(eq(alerts.workspaceId, workspace.id), eq(alerts.read, false)))
    .get()!.n;
  const showReviews = googleBusinessEnabled();
  const pendingReviews = showReviews ? pendingReplyCount(workspace.id) : 0;

  return (
    <div className="flex min-h-dvh">
      {/* Ops sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-white/[0.06] bg-ink-950 md:flex">
        <Link href="/dashboard" className="flex items-center gap-2.5 px-5 pb-4 pt-5">
          <BeaconMark size={30} />
          <Wordmark dark />
        </Link>
        <div className="mx-5 mb-1 border-t border-white/[0.07]" />

        <NavLinks
          unreadAlerts={unread}
          pendingReviews={pendingReviews}
          showReviews={showReviews}
        />

        <div className="border-t border-white/[0.07] px-5 py-4">
          <p className="truncate text-xs font-semibold text-white/85">{workspace.name}</p>
          <div className="mt-2 flex items-center justify-between">
            <span
              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                p.id === "free"
                  ? "border-white/15 text-white/50"
                  : "border-phosphor/40 text-phosphor"
              }`}
            >
              {p.name}
            </span>
            <LogoutButton />
          </div>
          <p className="mt-2 truncate font-mono text-[10px] text-white/30">
            {session.user.email}
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex items-center justify-between gap-3 border-b border-white/[0.06] bg-ink-950 px-4 py-3 md:hidden">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2">
            <BeaconMark size={24} />
          </Link>
          <MobileNavLinks showReviews={showReviews} />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
