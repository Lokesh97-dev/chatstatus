"use client";

// Act 4 — 23:41:17: count-up stats and the self-painting uptime wall.
import { useEffect, useState } from "react";
import { Act, useInView } from "./shared";

function useCountUp(target: number, on: boolean, dur = 1300) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, target, dur]);
  return v;
}

const WALL = [
  { name: "marketing-site", down: -1 },
  { name: "app.acme.dev", down: -1 },
  { name: "api /v1/health", down: 55 },
];
const WALL_CELLS = 60;

function wallColor(row: number, i: number, down: number) {
  if (i === down) return "bg-red-500";
  if (down >= 0 && i === down + 1) return "bg-yellow-400/80";
  return (i * 7 + row * 3) % 19 === 0 ? "bg-brand-600" : "bg-phosphor/75";
}

function RecoveryStats() {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const mins = useCountUp(37, inView);
  const chats = useCountUp(214, inView);
  return (
    <div ref={ref} className="grid gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08] sm:grid-cols-3">
      {[
        { v: `${mins} min`, label: "detected → resolved" },
        { v: String(chats), label: "visitors told the truth by the bot" },
        { v: "0", label: "support tickets created" },
      ].map((s) => (
        <div key={s.label} className="bg-ink-950 px-6 py-5">
          <p className="tabular font-mono text-3xl font-bold text-phosphor">{s.v}</p>
          <p className="kicker mt-1.5 text-white/35">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

export function RecoveryAct() {
  return (
    <Act id="t-recovery" className="border-b border-white/[0.06] py-24">
      <div className="mx-auto max-w-6xl px-4">
        <div className="max-w-xl" data-reveal>
          <p className="kicker text-phosphor/70">t+36:46 · 23:41:17</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">Recovery confirms itself.</h2>
          <p className="mt-3 text-sm leading-relaxed text-white/55">
            Two clean checks close the incident, the status page goes green, subscribers get the
            all-clear — and the wall remembers everything for 90 days, in public.
          </p>
        </div>

        <div className="mt-10" data-reveal style={{ "--d": "150ms" } as React.CSSProperties}>
          <RecoveryStats />
        </div>

        <div className="mt-10 space-y-3">
          {WALL.map((m, row) => (
            <div key={m.name} className="flex items-center gap-4">
              <p className="w-36 shrink-0 truncate font-mono text-[11.5px] text-white/45">
                {m.name}
              </p>
              <div className="grid flex-1 grid-cols-[repeat(60,1fr)] gap-[2px]">
                {Array.from({ length: WALL_CELLS }, (_, i) => (
                  <span
                    key={i}
                    className={`wall-cell h-7 rounded-[2px] ${wallColor(row, i, m.down)}`}
                    style={{ "--d": `${row * 120 + i * 12}ms` } as React.CSSProperties}
                  />
                ))}
              </div>
            </div>
          ))}
          <p className="kicker pl-40 text-white/25">
            ← 60 days ago · the one red cell is tonight · today →
          </p>
        </div>
      </div>
    </Act>
  );
}
