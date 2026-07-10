"use client";

// Composition root for the landing "incident tape": tracks which act is on
// screen (drives the nav status chip + tape rail) and stacks the acts.
import Link from "next/link";
import { useEffect, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { BeaconMark } from "@/components/brand";
import { Nav, TapeRail } from "./nav";
import { Hero } from "./hero";
import { FlatlineAct } from "./flatline";
import { DossierAct } from "./dossier";
import { ChatAct } from "./chat-demo";
import { RecoveryAct } from "./recovery";
import { FlowMapAct } from "./system-map";
import { PricingAct } from "./pricing";
import { TerminalCta } from "./terminal";

export function LandingExperience() {
  const [active, setActive] = useState("hero");

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-act]"));
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.getAttribute("data-act") || "hero");
        });
      },
      { rootMargin: "-42% 0px -42% 0px", threshold: 0 },
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  const incidentOpen = active === "t-fail" || active === "t-incident" || active === "t-visitor";

  return (
    <div className="bg-ink-950 text-white">
      <Nav incidentOpen={incidentOpen} />
      <TapeRail active={active} />
      <Hero />
      <FlatlineAct />
      <DossierAct />
      <ChatAct />
      <RecoveryAct />
      <FlowMapAct />
      <PricingAct />
      <TerminalCta />
      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8">
          <div className="flex items-center gap-2.5">
            <BeaconMark size={22} />
            <p className="kicker text-white/35">
              {APP_NAME.toLowerCase()} — ai support chat · uptime · status
            </p>
          </div>
          <div className="flex gap-5 text-sm text-white/40">
            <Link href="/login" className="hover:text-white/80">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-white/80">
              Start free
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
