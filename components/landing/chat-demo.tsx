"use client";

// Act 3 — 23:05:40: the interactive chat playground with the truth switch.
import { useEffect, useRef, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { Act } from "./shared";

const QUESTIONS = [
  "how do I export my data?",
  "why can't I load my tasks??",
  "is it down or is it just me?",
  "should I file a ticket?",
];

// The first question is a plain support question — answered from crawled site
// content with a citation, identical in both modes. The rest are outage
// questions, where being wired to the monitors changes everything.
const CONTENT_ANSWER =
  "You can export anytime from Settings → Data → Export — we build a ZIP of your workspace as CSV + JSON and email a download link when it's ready. (Source: acme.dev/docs/exporting-data.)";

const ANSWERS: Record<"live" | "blind", Record<string, string>> = {
  live: {
    [QUESTIONS[0]]: CONTENT_ANSWER,
    [QUESTIONS[1]]:
      "You're not doing anything wrong — our API has been down for about a minute (incident #4127, opened 23:05 UTC). Engineering is already on it. Live updates: status.acme.dev. Your data is safe.",
    [QUESTIONS[2]]:
      "It's us, not you. api.acme.dev started failing health checks at 23:04 UTC and an incident is open. Subscribe on the status page and you'll get the all-clear the moment it recovers.",
    [QUESTIONS[3]]:
      "No need — the incident is already open and the team has been paged. A ticket would only tell them what they know. Watch status.acme.dev; recovery usually lands within the hour.",
  },
  blind: {
    [QUESTIONS[0]]: CONTENT_ANSWER,
    [QUESTIONS[1]]:
      "Sorry you're having trouble! Try clearing your cache and cookies, then reload the page. If the problem persists, please email support@acme.dev with a screenshot.",
    [QUESTIONS[2]]:
      "I don't have any information about outages — everything should be working! Could you try a different browser or an incognito window?",
    [QUESTIONS[3]]:
      "Sure, I can help you file a ticket! Please describe your issue in detail and our team will get back to you within 1–2 business days.",
  },
};

type Msg = { role: "user" | "bot"; text: string };

function ChatDemo() {
  const [mode, setMode] = useState<"live" | "blind">("live");
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "bot",
      text: "Hi, I'm the acme.dev support bot — trained on acme.dev's docs & FAQ, and wired to the live outage above. Ask me an everyday question or an outage one.",
    },
  ]);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  useEffect(() => {
    scroller.current?.scrollTo({ top: 999999 });
  }, [messages]);

  const ask = (q: string) => {
    if (busy) return;
    const full = ANSWERS[mode][q];
    setMessages((m) => [...m, { role: "user", text: q }, { role: "bot", text: "" }]);
    setBusy(true);
    let i = 0;
    timer.current = setInterval(() => {
      i += 3;
      setMessages((m) => {
        const copy = m.slice();
        copy[copy.length - 1] = { role: "bot", text: full.slice(0, i) };
        return copy;
      });
      if (i >= full.length) {
        if (timer.current) clearInterval(timer.current);
        setBusy(false);
      }
    }, 20);
  };

  return (
    <div className="rounded-xl border border-white/10 bg-ink-900/90 shadow-[0_24px_80px_rgba(0,0,0,0.5)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <p className="kicker flex items-center gap-2 text-white/40">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              mode === "live" ? "glow-down animate-pulse bg-red-500" : "bg-white/25"
            }`}
          />
          acme.dev · support
        </p>
        {/* The truth switch */}
        <div className="inline-flex rounded-full border border-white/10 bg-ink-950 p-0.5">
          {(
            [
              ["live", "wired to monitors"],
              ["blind", "status-blind"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              disabled={busy}
              onClick={() => setMode(m)}
              className={`rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors disabled:opacity-60 ${
                mode === m
                  ? m === "live"
                    ? "bg-phosphor font-bold text-ink-950"
                    : "bg-white/20 font-bold text-white"
                  : "text-white/40 hover:text-white/70"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div ref={scroller} className="h-[320px] space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m, i) => (
          <p
            key={i}
            className={
              m.role === "user"
                ? "ml-auto w-fit max-w-[85%] rounded-lg rounded-br-sm bg-phosphor/90 px-3 py-1.5 text-[12.5px] font-medium text-ink-950"
                : "w-fit max-w-[92%] rounded-lg rounded-bl-sm border border-white/10 bg-white/[0.04] px-3 py-2 text-[12.5px] leading-relaxed text-white/75"
            }
          >
            {m.text}
            {m.role === "bot" && busy && i === messages.length - 1 ? (
              <span className="cursor-blink text-phosphor">▌</span>
            ) : null}
          </p>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-white/[0.07] px-4 py-3">
        {QUESTIONS.map((q) => (
          <button
            key={q}
            disabled={busy}
            onClick={() => ask(q)}
            className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] text-white/70 transition-colors hover:border-phosphor/50 hover:text-white disabled:opacity-40"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ChatAct() {
  return (
    <Act id="t-visitor" className="border-b border-white/[0.06] py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 lg:grid-cols-[0.85fr_1.15fr]">
        <div data-reveal>
          <p className="kicker text-phosphor/70">t+1:09 · 23:05:40</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight">
            A customer notices. You be the bot.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/55">
            {APP_NAME} trains on your website, docs and FAQ, so it answers everyday questions with
            citations — try <span className="font-semibold text-white/80">&ldquo;how do I export my
            data?&rdquo;</span> But it also checks live monitor state before every reply. Ask an
            outage question, then flip the switch to{" "}
            <span className="font-semibold text-white/80">status-blind</span> to hear what every
            other chatbot would have said at 23:05 last night.
          </p>
          <p className="kicker mt-6 text-white/30">
            ← the blind answers are how 214 tickets happen
          </p>
        </div>
        <div data-reveal style={{ "--d": "150ms" } as React.CSSProperties}>
          <ChatDemo />
        </div>
      </div>
    </Act>
  );
}
