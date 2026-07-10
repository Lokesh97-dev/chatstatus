"use client";

// Final CTA: the typewriter terminal.
import Link from "next/link";
import { useEffect, useState } from "react";
import { IconArrow } from "@/components/icons";
import { useInView } from "./shared";

const CMD = "beacon init acme.dev";
const CMD_OUT = [
  "✓ crawled 42 pages — chatbot trained, answers cite sources",
  "✓ monitor live: api.acme.dev · every 60s",
  "✓ status page published: acme.beacon.app",
  "→ you're on watch. total setup: 43s",
];

export function TerminalCta() {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const [typed, setTyped] = useState(0);
  const [lines, setLines] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setTyped(i);
      if (i >= CMD.length) {
        clearInterval(id);
        CMD_OUT.forEach((_, j) => {
          timeouts.push(setTimeout(() => setLines(j + 1), 380 * (j + 1)));
        });
      }
    }, 45);
    return () => {
      clearInterval(id);
      timeouts.forEach(clearTimeout);
    };
  }, [inView]);

  return (
    <section id="cta" data-act="cta" className="py-24">
      <div className="mx-auto max-w-3xl px-4 text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Your turn on watch.</h2>
        <div
          ref={ref}
          className="mt-8 rounded-xl border border-white/10 bg-ink-900/90 p-5 text-left font-mono text-[13px] leading-7 shadow-[0_24px_80px_rgba(0,0,0,0.5)]"
        >
          <p>
            <span className="text-phosphor">$ </span>
            <span className="text-white/85">{CMD.slice(0, typed)}</span>
            <span className="cursor-blink text-phosphor">▌</span>
          </p>
          {CMD_OUT.slice(0, lines).map((l, i) => (
            <p key={i} className={`animate-fade-rise ${i === CMD_OUT.length - 1 ? "text-phosphor" : "text-white/55"}`}>
              {l}
            </p>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 rounded-md bg-phosphor px-6 py-3 text-sm font-semibold text-ink-950 shadow-[0_0_24px_rgba(58,227,143,0.35)] transition-shadow hover:shadow-[0_0_36px_rgba(58,227,143,0.5)]"
          >
            Start free <IconArrow width={15} height={15} />
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-white/15 px-6 py-3 text-sm font-medium text-white/80 hover:border-white/30 hover:text-white"
          >
            Sign in
          </Link>
        </div>
        <p className="kicker mt-5 text-white/30">no credit card · live in 5 minutes</p>
      </div>
    </section>
  );
}
