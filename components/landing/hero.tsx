"use client";

// Act 0: radar sweep, asymmetric type, and a genuinely live demo feed.
import Link from "next/link";
import { useEffect, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { IconArrow } from "@/components/icons";

function LiveClock() {
  const [t, setT] = useState("--:--:--");
  useEffect(() => {
    const tick = () => setT(new Date().toISOString().slice(11, 19));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular">{t} utc</span>;
}

const FEED = [
  { name: "marketing-site", base: 182 },
  { name: "app.acme.dev", base: 94 },
  { name: "api /v1/health", base: 121 },
];

function LiveFeed() {
  // Deterministic seed so SSR and hydration agree; jitter starts client-side.
  const [hist, setHist] = useState<number[][]>(() =>
    FEED.map((m, r) =>
      Array.from({ length: 22 }, (_, j) => m.base + (((j * 13 + r * 7) % 17) - 8)),
    ),
  );
  useEffect(() => {
    const id = setInterval(() => {
      setHist((rows) =>
        rows.map((r, i) => {
          const next = Math.max(
            30,
            Math.round(FEED[i].base + (Math.random() - 0.5) * FEED[i].base * 0.45),
          );
          return [...r.slice(1), next];
        }),
      );
    }, 1500);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {FEED.map((m, i) => {
        const row = hist[i];
        const min = Math.min(...row);
        const max = Math.max(...row);
        const range = Math.max(1, max - min);
        return (
          <div
            key={m.name}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-ink-900/70 px-3.5 py-2.5"
          >
            <span className="flex items-center gap-2 font-mono text-[11.5px] text-white/70">
              <span className="glow-up h-1.5 w-1.5 rounded-full bg-phosphor" />
              {m.name}
            </span>
            <span className="flex items-end gap-[2px]" aria-hidden>
              {row.slice(-16).map((v, j) => (
                <span
                  key={j}
                  className="w-[3px] rounded-sm bg-phosphor/60"
                  style={{ height: `${5 + ((v - min) / range) * 14}px` }}
                />
              ))}
            </span>
            <span className="tabular font-mono text-[11.5px] text-white/40">
              {row[row.length - 1]}ms
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Hero() {
  return (
    <header data-act="hero" className="bg-grid-dark relative overflow-hidden border-b border-white/[0.06]">
      {/* Radar sweep, half off-canvas */}
      <div
        className="pointer-events-none absolute -right-44 top-6 hidden h-[620px] w-[620px] opacity-80 md:block"
        aria-hidden
      >
        {[0, 0.22, 0.44, 0.66].map((r) => (
          <div
            key={r}
            className="absolute rounded-full border border-phosphor/15"
            style={{ inset: `${r * 50}%` }}
          />
        ))}
        <div className="radar-sweep absolute inset-0" />
        <span className="glow-up absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-phosphor" />
        <span className="absolute left-[63%] top-[34%] h-1.5 w-1.5 rounded-full bg-phosphor/90" />
        <span className="absolute left-[38%] top-[62%] h-1.5 w-1.5 rounded-full bg-phosphor/60" />
        <span className="absolute left-[27%] top-[30%] h-1.5 w-1.5 rounded-full bg-phosphor/40" />
      </div>

      <div className="relative mx-auto flex min-h-[88vh] max-w-6xl flex-col px-4 pt-16">
        <p className="kicker flex flex-wrap items-center gap-x-3 gap-y-1 text-phosphor/70">
          <span className="glow-up inline-block h-1.5 w-1.5 rounded-full bg-phosphor" />
          <LiveClock />
          <span className="text-white/25">·</span>
          <span className="text-white/45">replaying incident #4127 — recorded last night</span>
        </p>

        <h1 className="mt-10 flex max-w-4xl flex-col font-bold tracking-tight">
          <span className="font-mono text-base font-normal text-white/40 sm:text-lg">
            23:04 utc —
          </span>
          <span className="text-5xl leading-[1.02] sm:text-7xl lg:text-[5.4rem]">
            an API dies.
          </span>
          <span className="self-end text-5xl leading-[1.02] text-phosphor sm:text-7xl lg:text-[5.4rem]">
            nobody panics.
          </span>
        </h1>

        <p className="mt-8 max-w-xl text-[15px] leading-relaxed text-white/60">
          {APP_NAME} trains a support chatbot on your website, docs and FAQ so it answers customers
          all day with citations — then wires it to your uptime monitors so it never lies when
          you&rsquo;re down. This page is not a pitch. It is the tape of the 37 minutes that make
          the pitch unnecessary.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            onClick={() => document.getElementById("t-fail")?.scrollIntoView()}
            className="inline-flex items-center gap-2 rounded-md bg-phosphor px-5 py-2.5 text-sm font-semibold text-ink-950 shadow-[0_0_24px_rgba(58,227,143,0.35)] transition-shadow hover:shadow-[0_0_36px_rgba(58,227,143,0.5)]"
          >
            ▶ Play the tape
          </button>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 rounded-md border border-white/15 px-5 py-2.5 text-sm font-medium text-white/80 hover:border-white/30 hover:text-white"
          >
            Start free <IconArrow width={15} height={15} />
          </Link>
          <span className="kicker text-white/30">no credit card · one script tag</span>
        </div>

        <div className="mt-auto pb-6 pt-16">
          <p className="kicker mb-2.5 text-white/30">
            live demo feed — these numbers are moving because monitors never sleep
          </p>
          <LiveFeed />
        </div>
      </div>
    </header>
  );
}
