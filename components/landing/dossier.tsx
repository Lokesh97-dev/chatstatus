"use client";

// Act 2 — 23:05:02: the incident as a paper dossier on the dark ops floor.
import { APP_NAME } from "@/lib/config";
import { Act } from "./shared";

const DOSSIER_ROWS = [
  ["23:04:31", "check missed — api /v1/health (timeout 10s)"],
  ["23:05:02", "second miss. threshold met → incident #4127 opened"],
  ["23:05:02", "email dispatched → ops@acme.dev"],
  ["23:05:04", "chatbot re-briefed: outage-aware answers ON"],
  ["23:05:06", "status page flipped to “degraded”"],
];

export function DossierAct() {
  return (
    <Act id="t-incident" className="border-b border-white/[0.06] py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-[0.85fr_1.15fr]">
        <div data-reveal>
          <p className="kicker text-phosphor/70">t+0:31 · 23:05:02</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">Two misses. Zero drama.</h2>
          <p className="mt-3 text-sm leading-relaxed text-white/55">
            The second failed check confirms it. In the same second, {APP_NAME} does four things:
            pages you, opens a public incident, re-briefs the chatbot, and flips the status page.
            You haven&rsquo;t unlocked your phone yet.
          </p>
          <p className="kicker mt-6 text-white/30">every incident leaves a paper trail ↗</p>
        </div>

        {/* Paper artifact on the dark ops floor */}
        <div className="relative" data-reveal style={{ "--d": "150ms" } as React.CSSProperties}>
          <div className="-rotate-1 rounded-sm bg-[#edefe9] p-6 text-ink-950 shadow-[0_30px_80px_rgba(0,0,0,0.55)] sm:p-8">
            <div className="flex items-start justify-between border-b-2 border-ink-950/80 pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-950/50">
                  beacon incident record
                </p>
                <p className="mt-1 font-mono text-lg font-bold tracking-tight">#4127 — api /v1/health</p>
              </div>
              <span className="rotate-[7deg] border-2 border-red-600/80 px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-widest text-red-600/90">
                open
              </span>
            </div>
            <div className="mt-4 space-y-2.5">
              {DOSSIER_ROWS.map(([t, ev], i) => (
                <p
                  key={i}
                  className="flex gap-3 font-mono text-[12px] leading-relaxed"
                  data-reveal
                  style={{ "--d": `${250 + i * 130}ms` } as React.CSSProperties}
                >
                  <span className="tabular shrink-0 text-ink-950/45">{t}</span>
                  <span className="text-ink-950/85">{ev}</span>
                </p>
              ))}
            </div>
            {/* Perforated telegram: the alert email */}
            <div className="mt-5 border-t-2 border-dashed border-ink-950/25 pt-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-950/45">
                ✉ dispatch · 23:05:02 → ops@acme.dev
              </p>
              <p className="mt-1.5 font-mono text-[12px] text-ink-950/80">
                [beacon] DOWN: api /v1/health — incident #4127 opened. 2 failed checks.
                Status page updated automatically.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Act>
  );
}
