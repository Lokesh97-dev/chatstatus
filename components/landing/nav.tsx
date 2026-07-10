"use client";

import Link from "next/link";
import { BeaconMark, Wordmark } from "@/components/brand";

export const TAPE = [
  { id: "t-fail", t: "23:04:31", label: "first miss" },
  { id: "t-incident", t: "23:05:02", label: "incident opens" },
  { id: "t-visitor", t: "23:05:40", label: "a visitor asks" },
  { id: "t-recovery", t: "23:41:17", label: "recovery" },
];

export function Nav({ incidentOpen }: { incidentOpen: boolean }) {
  return (
    <nav className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
        <Link href="/" className="flex items-center gap-2.5">
          <BeaconMark size={28} />
          <Wordmark dark />
        </Link>
        <div className="flex items-center gap-4">
          <span
            className={`kicker hidden items-center gap-2 rounded-full border px-3 py-1 transition-colors sm:flex ${
              incidentOpen
                ? "border-red-500/40 text-red-300"
                : "border-phosphor/25 text-phosphor/80"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                incidentOpen ? "glow-down animate-pulse bg-red-500" : "glow-up bg-phosphor"
              }`}
            />
            {incidentOpen ? "incident #4127 open" : "all systems go"}
          </span>
          <a href="#pricing" className="kicker hidden text-white/50 hover:text-white md:block">
            Pricing
          </a>
          <Link href="/login" className="text-sm font-medium text-white/70 hover:text-white">
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-md bg-phosphor px-3.5 py-2 text-sm font-semibold text-ink-950 hover:bg-brand-300"
          >
            Start free
          </Link>
        </div>
      </div>
    </nav>
  );
}

export function TapeRail({ active }: { active: string }) {
  return (
    <div className="fixed left-5 top-1/2 z-30 hidden -translate-y-1/2 xl:block">
      <p className="kicker mb-5 pl-4 !text-[9px] text-white/20">the tape</p>
      <div className="flex flex-col gap-6 border-l border-white/10 pl-4">
        {TAPE.map((s) => {
          const on = active === s.id;
          return (
            <button
              key={s.id}
              onClick={() => document.getElementById(s.id)?.scrollIntoView()}
              className="relative text-left"
            >
              <span
                className={`absolute -left-[21px] top-1 h-2 w-2 rounded-full transition-colors ${
                  on ? "glow-up bg-phosphor" : "bg-white/15"
                }`}
              />
              <span
                className={`block font-mono text-[11px] tabular transition-colors ${
                  on ? "text-phosphor" : "text-white/25"
                }`}
              >
                {s.t}
              </span>
              <span className={`kicker !text-[9px] ${on ? "text-white/70" : "text-white/20"}`}>
                {s.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
