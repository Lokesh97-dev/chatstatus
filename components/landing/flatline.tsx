"use client";

// Act 1 — 23:04:31: the self-drawing latency trace that flatlines.
import { APP_NAME } from "@/lib/config";
import { Act } from "./shared";

const TRACE_GREEN = (() => {
  let d = "M0 96";
  for (let x = 48; x <= 600; x += 48) {
    const h = 16 + ((x * 37) % 24);
    d += ` L${x - 8} 96 L${x} ${96 - h} L${x + 8} 96`;
  }
  d += " L648 96 L662 138";
  return d;
})();
const TRACE_RED = "M662 138 L1000 138";

export function FlatlineAct() {
  return (
    <Act id="t-fail" className="relative overflow-hidden border-b border-white/[0.06] py-24">
      <div
        className="pointer-events-none absolute -left-8 top-4 select-none font-mono text-[19vw] font-bold leading-none text-white/[0.035]"
        aria-hidden
      >
        23:04:31
      </div>
      <div className="relative mx-auto max-w-6xl px-4">
        <div className="ml-auto max-w-md text-right" data-reveal>
          <p className="kicker text-phosphor/70">t+0:00 · 23:04:31</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">It starts with silence.</h2>
          <p className="mt-3 text-sm leading-relaxed text-white/55">
            A 10-second timeout where 120 milliseconds should be. {APP_NAME} does not page you —
            one blip is just the internet being the internet. It schedules an immediate re-check
            and holds its breath.
          </p>
        </div>

        <div className="relative mt-14">
          <svg viewBox="0 0 1000 170" className="h-44 w-full" preserveAspectRatio="none" aria-hidden>
            <line x1="0" y1="96" x2="1000" y2="96" stroke="rgba(255,255,255,0.05)" />
            <path
              d={TRACE_GREEN}
              pathLength={1}
              className="trace-draw trace-green"
              stroke="#3ae38f"
              strokeWidth="2"
              fill="none"
              strokeLinejoin="round"
            />
            <path
              d={TRACE_RED}
              pathLength={1}
              className="trace-draw trace-red"
              stroke="#ef4444"
              strokeWidth="2"
              fill="none"
            />
            <circle cx="662" cy="138" r="4.5" fill="#ef4444" className="trace-late" />
            <circle cx="662" cy="138" r="11" stroke="#ef4444" strokeWidth="1" fill="none" opacity="0.45" className="trace-late" />
          </svg>
          <p className="absolute left-[2%] top-0 font-mono text-[11px] text-white/30" data-reveal>
            avg 118ms · api /v1/health
          </p>
          <p className="trace-late absolute right-[4%] top-[76%] font-mono text-[11px] font-semibold text-red-400">
            TIMEOUT · 10,000ms
          </p>
        </div>
      </div>
    </Act>
  );
}
