"use client";

import { useEffect, useRef, useState } from "react";

interface Source {
  title: string;
  url: string;
}

interface Msg {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Tiny, safe markdown renderer: links, bold, inline code, paragraphs, bullets. */
function renderMarkdown(text: string): string {
  let html = escapeHtml(text);
  html = html.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

  const blocks = html.split(/\n{2,}/).map((block) => {
    const lines = block.split("\n");
    const isList = lines.every((l) => /^\s*[-*]\s+/.test(l) || l.trim() === "");
    if (isList && lines.some((l) => l.trim() !== "")) {
      const items = lines
        .filter((l) => l.trim() !== "")
        .map((l) => `<li>${l.replace(/^\s*[-*]\s+/, "")}</li>`)
        .join("");
      return `<ul>${items}</ul>`;
    }
    return `<p>${block.replace(/\n/g, "<br/>")}</p>`;
  });
  return blocks.join("");
}

function getVisitorId(): string {
  if (typeof window === "undefined") return "ssr";
  const key = "beacon_visitor_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

export function Chat({
  botId,
  botName,
  color,
  welcome,
  badge,
  compact = false,
}: {
  botId: string;
  botName: string;
  color: string;
  welcome: string;
  badge: boolean;
  compact?: boolean;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  async function send() {
    const question = input.trim();
    if (!question || busy) return;
    setInput("");
    setBusy(true);

    const history = msgs.map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [
      ...m,
      { role: "user", content: question },
      { role: "assistant", content: "" },
    ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          botId,
          message: question,
          history,
          visitorId: getVisitorId(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: "Something went wrong" }));
        setMsgs((m) => {
          const copy = [...m];
          copy[copy.length - 1] = {
            role: "assistant",
            content: data.error || "Something went wrong. Please try again.",
          };
          return copy;
        });
        return;
      }

      let sources: Source[] = [];
      try {
        const header = res.headers.get("x-beacon-sources");
        if (header) sources = JSON.parse(decodeURIComponent(header));
      } catch {
        sources = [];
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        const current = acc;
        setMsgs((m) => {
          const copy = [...m];
          copy[copy.length - 1] = { role: "assistant", content: current, sources };
          return copy;
        });
      }
    } catch {
      setMsgs((m) => {
        const copy = [...m];
        copy[copy.length - 1] = {
          role: "assistant",
          content: "Connection lost — please try again.",
        };
        return copy;
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`flex h-full min-h-0 flex-col bg-white ${compact ? "" : "rounded-xl border border-gray-200 shadow-sm"}`}>
      <div
        className="flex items-center gap-2.5 px-4 py-3"
        style={{ backgroundColor: color }}
      >
        <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-white/15">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 14.5a2.5 2.5 0 0 1-2.5 2.5H8l-4.5 4V6a2.5 2.5 0 0 1 2.5-2.5h12.5A2.5 2.5 0 0 1 21 6z" />
          </svg>
        </span>
        <div>
          <p className="text-sm font-semibold leading-tight text-white">{botName}</p>
          <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] leading-tight text-white/75">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]" />
            online · ai assistant
          </p>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-gray-50 px-4 py-4">
        <Bubble role="assistant" html={renderMarkdown(welcome)} color={color} />
        {msgs.map((m, i) => (
          <Bubble
            key={i}
            role={m.role}
            html={renderMarkdown(m.content || (busy && i === msgs.length - 1 ? "…" : ""))}
            color={color}
            sources={m.sources}
          />
        ))}
      </div>

      <div className="border-t border-gray-200 bg-white px-3 py-3">
        <div className="flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Ask a question…"
            className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm focus:border-gray-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={busy || !input.trim()}
            className="rounded-full px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            style={{ backgroundColor: color }}
          >
            {busy ? "…" : "Send"}
          </button>
        </div>
        {badge ? (
          <p className="mt-2 text-center font-mono text-[9px] uppercase tracking-[0.16em] text-gray-400">
            powered by{" "}
            <a href="/" target="_blank" className="font-semibold text-brand-700 hover:underline">
              beacon
            </a>
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Bubble({
  role,
  html,
  color,
  sources,
}: {
  role: "user" | "assistant";
  html: string;
  color: string;
  sources?: Source[];
}) {
  if (role === "user") {
    return (
      <div className="flex justify-end">
        <div
          className="chat-md max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 text-sm text-white"
          style={{ backgroundColor: color }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1.5">
      <div
        className="chat-md max-w-[85%] rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-800 shadow-sm"
        dangerouslySetInnerHTML={{ __html: html || "<p>…</p>" }}
      />
      {sources && sources.length > 0 ? (
        <div className="flex max-w-[85%] flex-wrap gap-1.5">
          {sources.map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] text-gray-500 hover:border-gray-300 hover:text-gray-700"
            >
              {s.title.length > 40 ? s.title.slice(0, 40) + "…" : s.title}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}
