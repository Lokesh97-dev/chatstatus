# ⚡ Beacon

**AI support chat, uptime monitoring & status pages — one tool.**

Customers train an AI chatbot on their website (one script tag to embed), Beacon monitors
their sites/APIs around the clock, and each workspace gets a public status page. The
differentiator: the chatbot reads live monitor status, so during an outage it tells visitors
the truth and links the status page instead of hallucinating.

Business model, unit economics and go-to-market: see **[BUSINESS.md](BUSINESS.md)**.
Production deployment on Oracle Cloud (free tier): see **[deploy/DEPLOY.md](deploy/DEPLOY.md)**.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · SQLite + Drizzle ORM (FTS5 retrieval) ·
better-auth · Anthropic API (streaming) · Stripe · nodemailer. One process, one file database —
runs comfortably on a single small VM.

## Run locally

```bash
npm install
npm run db:push        # create the SQLite schema (data/beacon.db)
npm run seed           # demo account + sample data
npm run dev            # http://localhost:3000
```

Log in with **demo@beacon.app / demo1234**, or sign up fresh. The demo workspace has a trained
bot, two monitors, 90 days of uptime history, and a status page at `/status/taskflow`.

Demo an outage (dev mode): `curl -X POST "http://localhost:3000/api/test-target?mode=down"` —
within ~2 check intervals the monitor goes red, an incident opens, the status page flips, and
the chatbot starts telling visitors about the outage. `?mode=up` recovers it.

Production mode: `npm run build && npm run start`.

## Environment variables (.env)

Every integration degrades gracefully when unset — the app always runs.

| Variable | Purpose | When unset |
|---|---|---|
| `APP_URL` | Public URL (no trailing slash) | defaults to localhost:3000 |
| `BETTER_AUTH_SECRET` | Session signing key (`openssl rand -hex 32`) | dev fallback |
| `ANTHROPIC_API_KEY` | Real AI answers (console.anthropic.com) | extractive fallback answers |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_BUSINESS` | Paid plans | plan switching simulated |
| `SMTP_HOST/PORT/USER/PASS`, `ALERT_FROM` | Downtime alert emails | in-app alerts only |

## How it works

- **Chatbot** — `lib/crawler.ts` crawls the customer's site (same-origin BFS, page caps by
  plan), chunks text (~1,200 chars), and indexes it in SQLite **FTS5**. `app/api/chat` does
  BM25 retrieval (`lib/retrieval.ts`), injects live monitor status, and streams a Claude answer
  (`lib/ai.ts`) — Haiku 4.5 on Free/Pro, Opus 4.8 on Business. Embedding is one script tag:
  `public/widget.js` → floating bubble → iframe of `/w/[botId]`.
- **Uptime** — `instrumentation.ts` starts `lib/monitor.ts` inside the Next.js server: every
  30s it checks due monitors (per-monitor interval), records results, opens an incident +
  alert (+email) after 2 consecutive failures, auto-resolves on recovery.
- **Status pages** — `/status/[slug]` renders live component status, 90-day uptime bars, and
  incident history. Free-plan pages and widgets carry the "Powered by Beacon" badge (the
  acquisition loop).
- **Billing** — Stripe Checkout + webhook (`app/api/stripe/*`); plan limits enforced in
  `lib/actions.ts` and metering in `lib/metering.ts`.

## Project map

```
app/                  pages & API routes (marketing, auth, dashboard, /w, /status, api/*)
lib/                  config, db(+schema), auth, crawler, retrieval, ai, monitor, alerts,
                      billing, metering, actions (server actions)
components/           ui primitives, chat widget UI, uptime bars
public/widget.js      the embeddable script customers paste
public/test-site/     a fake product site used for demos & crawler tests
scripts/seed.ts       demo data     scripts/testkit.ts  verification helpers
deploy/               OCI setup script, systemd unit, Caddyfile, backups, DEPLOY.md
```

## Scaling path (documented, not premature)

SQLite→Postgres is a Drizzle driver swap when needed; BM25→embeddings upgrade slots into
`lib/retrieval.ts`; monitor scheduler can move to a separate worker process by importing
`startScheduler` elsewhere. None of this is needed before meaningful revenue.
