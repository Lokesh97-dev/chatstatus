"use client";

// The system map: packet-flow diagram between the three organs.
import { Act } from "./shared";

const STAGES = [
  {
    n: "01 · sensors",
    title: "Probes",
    body: "HTTP checks every 30s–5min from the moment you paste a URL. Latency, status code, keyword match.",
  },
  {
    n: "02 · reflex",
    title: "Incident engine",
    body: "Two misses opens an incident, pages you, and starts a public timeline. Two clean checks closes it.",
  },
  {
    n: "03 · voice",
    title: "Chatbot + status page",
    body: "The bot is trained on your site, docs & FAQ to answer everyday questions with citations — and both read live monitor state, so mid-outage customers get the truth with a link, not a shrug.",
  },
];

export function FlowMapAct() {
  return (
    <Act id="system" className="border-b border-white/[0.06] py-24">
      <div className="mx-auto max-w-6xl px-4">
        <div data-reveal>
          <p className="kicker text-phosphor/70">the system</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight">
            One nervous system. Three organs.
          </h2>
        </div>
        <div className="mt-12 flex flex-col items-stretch md:flex-row md:items-center">
          {STAGES.map((s, i) => (
            <div key={s.n} className="contents">
              {i > 0 ? (
                <>
                  <div className="dash-line hidden h-[2px] w-14 shrink-0 self-center md:block" aria-hidden />
                  <div className="dash-line-v mx-auto h-10 w-[2px] md:hidden" aria-hidden />
                </>
              ) : null}
              <div
                className="flex-1 rounded-xl border border-white/[0.08] bg-ink-900/60 p-6"
                data-reveal
                style={{ "--d": `${i * 160}ms` } as React.CSSProperties}
              >
                <p className="kicker text-phosphor/60">{s.n}</p>
                <h3 className="mt-2.5 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/55">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="kicker mt-8 text-white/30" data-reveal>
          the connection nobody else has: the mouth is wired to the pulse
        </p>
      </div>
    </Act>
  );
}
