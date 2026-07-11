"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconOverview,
  IconChat,
  IconPulse,
  IconStatus,
  IconIncident,
  IconBell,
  IconStar,
  IconCard,
  IconGear,
} from "./icons";

const NAV = [
  { href: "/dashboard", label: "Overview", Icon: IconOverview, exact: true },
  { href: "/dashboard/bots", label: "Chatbots", Icon: IconChat },
  { href: "/dashboard/monitors", label: "Monitors", Icon: IconPulse },
  { href: "/dashboard/status-pages", label: "Status pages", Icon: IconStatus },
  { href: "/dashboard/incidents", label: "Incidents", Icon: IconIncident },
  { href: "/dashboard/alerts", label: "Alerts", Icon: IconBell },
  { href: "/dashboard/reviews", label: "Reviews", Icon: IconStar },
  { href: "/dashboard/billing", label: "Billing", Icon: IconCard },
  { href: "/dashboard/settings", label: "Settings", Icon: IconGear },
];

export interface NavProps {
  unreadAlerts: number;
  pendingReviews?: number;
  showReviews?: boolean;
}

function visibleNav(showReviews: boolean | undefined) {
  return showReviews ? NAV : NAV.filter((n) => n.label !== "Reviews");
}

function badgeFor(label: string, { unreadAlerts, pendingReviews }: NavProps): number {
  if (label === "Alerts") return unreadAlerts;
  if (label === "Reviews") return pendingReviews ?? 0;
  return 0;
}

export function NavLinks(props: NavProps) {
  const pathname = usePathname();
  return (
    <nav className="flex-1 space-y-0.5 px-3 py-3">
      {visibleNav(props.showReviews).map(({ href, label, Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        const badge = badgeFor(label, props);
        return (
          <Link
            key={href}
            href={href}
            className={`group flex items-center justify-between rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
              active
                ? "bg-white/[0.07] text-phosphor"
                : "text-white/55 hover:bg-white/[0.04] hover:text-white/90"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon
                className={active ? "text-phosphor" : "text-white/35 group-hover:text-white/70"}
              />
              {label}
            </span>
            {badge > 0 ? (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  label === "Alerts"
                    ? "bg-red-500/15 text-red-400"
                    : "bg-amber-500/15 text-amber-400"
                }`}
              >
                {badge}
              </span>
            ) : null}
            {active ? <span className="glow-up h-1 w-1 rounded-full bg-phosphor" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNavLinks({ showReviews }: { showReviews?: boolean }) {
  const pathname = usePathname();
  return (
    <div className="flex items-center gap-1 overflow-x-auto">
      {visibleNav(showReviews).map(({ href, label, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`whitespace-nowrap rounded px-2 py-1 text-xs ${
              active ? "bg-white/10 text-phosphor" : "text-white/60"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}
