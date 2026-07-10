"use client";

// Pricing as a live config console, not a card grid.
import Link from "next/link";
import { useState } from "react";
import { PLANS, type PlanId } from "@/lib/config";
import { IconArrow } from "@/components/icons";
import { Act } from "./shared";

const PITCH: Record<PlanId, string> = {
  free: "Kick the tires on the real product. One bot, two monitors, a public status page — free forever.",
  pro: "For a live SaaS. Sixty-second checks, three thousand answers a month, your branding only.",
  business:
    "Opus-grade answers and 30-second checks, for teams whose downtime bill has a comma in it.",
};

export function PricingAct() {
  const [planId, setPlanId] = useState<PlanId>("pro");
  const p = PLANS[planId];
  const rows: [string, string][] = [
    ["plan", `"${p.id}"`],
    ["price", p.price === 0 ? "$0 forever" : `$${p.price}/mo`],
    ["ai_chatbots", `${p.bots} × ${p.pagesPerBot.toLocaleString()} pages`],
    ["messages_per_mo", p.messagesPerMonth.toLocaleString()],
    ["answer_model", p.chatModel],
    ["monitors", `${p.monitors} @ ${p.minIntervalSec}s checks`],
    ["status_pages", p.id === "business" ? "unlimited" : String(p.statusPages)],
    ["branding", p.badge ? `"powered by beacon"` : "off"],
  ];

  return (
    <Act id="pricing" className="border-b border-white/[0.06] py-24">
      <div className="mx-auto max-w-6xl px-4">
        <div data-reveal>
          <p className="kicker text-phosphor/70">pricing</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">
            Same reflexes. Bigger territory.
          </h2>
        </div>

        <div className="mt-8 inline-flex rounded-lg border border-white/10 bg-ink-900 p-1" data-reveal>
          {Object.values(PLANS).map((pl) => (
            <button
              key={pl.id}
              onClick={() => setPlanId(pl.id)}
              className={`rounded-md px-4 py-1.5 font-mono text-xs uppercase tracking-[0.14em] transition-colors ${
                planId === pl.id
                  ? "bg-phosphor font-bold text-ink-950"
                  : "text-white/50 hover:text-white"
              }`}
            >
              {pl.name}
              {pl.price > 0 ? ` $${pl.price}` : ""}
            </button>
          ))}
        </div>

        <div
          className="mt-6 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]"
          data-reveal
          style={{ "--d": "120ms" } as React.CSSProperties}
        >
          {/* Config readout */}
          <div className="rounded-xl border border-white/10 bg-ink-900/70 p-6">
            <div key={planId} className="animate-fade-rise whitespace-pre font-mono text-[13px] leading-7">
              <p className="text-white/30"># beacon.config — {p.name.toLowerCase()}</p>
              {rows.map(([k, v]) => (
                <p key={k}>
                  <span className="text-white/40">{k.padEnd(17)}</span>
                  <span className="text-white/30">= </span>
                  <span className={k === "answer_model" || k === "price" ? "text-phosphor" : "text-white/80"}>
                    {v}
                  </span>
                </p>
              ))}
            </div>
          </div>

          {/* The commit */}
          <div className="flex flex-col justify-center">
            <p className="tabular text-5xl font-bold tracking-tight">
              ${p.price}
              <span className="font-mono text-base font-normal text-white/35">/mo</span>
            </p>
            <p key={planId + "-pitch"} className="animate-fade-rise mt-4 max-w-sm text-sm leading-relaxed text-white/60">
              {PITCH[planId]}
            </p>
            <Link
              href="/signup"
              className="mt-7 inline-flex w-fit items-center gap-2 rounded-md bg-phosphor px-5 py-2.5 text-sm font-semibold text-ink-950 hover:bg-brand-300"
            >
              Deploy {p.name.toLowerCase()} <IconArrow width={15} height={15} />
            </Link>
            <p className="kicker mt-4 text-white/30">upgrade or bail anytime · billing by stripe</p>
          </div>
        </div>
      </div>
    </Act>
  );
}
