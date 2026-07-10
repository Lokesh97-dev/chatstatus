# Beacon — Business Plan & Go-to-Market Playbook

**One line:** AI support chatbot + uptime monitoring + status pages for SaaS and small software
teams, bundled in one $0/$49/$119 subscription.

---

## 1. Why this business (the evidence)

Every module of Beacon clones a model with public proof of $1M+ ARR reached by tiny teams:

| Comp | What they sell | Public signal |
|---|---|---|
| **Chatbase** | AI chatbot trained on your docs | ~$4M ARR reported within ~1 year, started as a solo side project |
| **Instatus** | Status pages | Solo founder, publicly shared ~$1M ARR |
| **UptimeRobot** | Uptime monitoring | Tens of millions of monitors; the "free uptime monitor" search market is huge |
| **Better Stack** | Uptime + status + incidents bundle | Scaled past ~$10M ARR by bundling exactly these adjacent tools |

**Beacon's wedge — the combo nobody has:** the chatbot reads live monitor status. During an
outage, visitors asking the chat bubble "why is this broken?" get an honest answer plus a status
page link instead of a hallucination. Chatbase can't say your API is down; UptimeRobot can't
answer support questions. Same buyer, one subscription, two reasons not to churn.

## 2. Pricing & plans

| | Free | Pro $49/mo | Business $119/mo |
|---|---|---|---|
| AI chatbots | 1 (30 pages) | 3 (500 pages) | 10 (2,000 pages) |
| AI messages/mo | 40 | 3,000 | 10,000 |
| Chat model | Haiku 4.5 | Haiku 4.5 | **Claude Opus 4.8** |
| Monitors | 2 @ 5 min | 20 @ 1 min | 50 @ 30 sec |
| Status pages | 1 | 3 | Unlimited |
| "Powered by Beacon" badge | Yes (viral loop) | No | No |
| Alerts | In-app | + Email | + Email |

Free tier is deliberately useful — the badge on free widgets/status pages is the acquisition
engine (Linktree/Statuspage playbook). Pro is priced against buying Chatbase Hobby (~$40) *plus*
an uptime tool (~$20+): the bundle is cheaper than the parts.

## 3. Unit economics

Per AI message (measured shape: ~2.5K input tokens of retrieved context + ~300 output tokens):

| Model | Input $/MTok | Output $/MTok | Cost per message |
|---|---|---|---|
| claude-haiku-4-5 (Free/Pro) | $1.00 | $5.00 | **≈ $0.004** |
| claude-opus-4-8 (Business) | $5.00 | $25.00 | **≈ $0.020** |

Worst-case monthly COGS per customer (every message used — real usage runs far lower):

- **Pro:** 3,000 × $0.004 = **$12** vs $49 → ≥75% gross margin. Monitors cost ≈ $0 (HTTP checks).
- **Business:** 10,000 × $0.02 = **$200** vs $119 → negative *only at 100% utilization*.
  Typical chatbot utilization is 10–30%; at 30% (3,000 msgs) COGS = $60 → 50% margin.
  **Levers if a whale appears:** fair-use clause (in ToS), switch overflow to Haiku, or add a
  metered overage ($5 per extra 1,000 messages). Revisit when the first Business customer
  crosses 5,000 msgs/mo.
- **Free:** 40 × $0.004 = $0.16/user/mo — cheap CAC.
- **Hosting:** $0 on OCI Always Free (4-core/24GB ARM VM handles thousands of monitors and
  chat sessions). First real infra spend only comes with scale — a good problem.

**Path to $1M ARR:** $83.4K MRR ≈ **1,700 Pro** or **1,200 Pro + 200 Business** customers.
At benchmark freemium conversion (2–4%), that's a ~50–80K free-signup funnel over 2–3 years —
demanding but exactly the curve Chatbase/Senja/Instatus rode.

## 4. Go-to-market playbook (in order of leverage)

1. **SEO on uptime intent (the wedge).** "free uptime monitor", "uptimerobot alternative",
   "free status page" have massive search volume and weak content. Ship comparison pages
   (Beacon vs UptimeRobot / vs Chatbase / vs Better Stack) and programmatic pages
   ("status page for Shopify apps", "uptime monitoring for indie hackers"). Uptime is the
   free-user magnet; the AI chatbot is the paid upsell inside the product.
2. **The badge loop.** Every free widget and status page carries "⚡ Powered by Beacon" in
   front of exactly your buyer (people who run websites). This compounds with customer count —
   protect it, measure it (add ?ref= tracking), never remove it from Free.
3. **Launches.** Product Hunt (angle: "your support bot finally knows when you're down"),
   Hacker News Show HN, r/SaaS, r/selfhosted, Indie Hackers. Each launch also earns backlinks
   that feed #1.
4. **Affiliates at 30% recurring.** Standard for this category (Chatbase/Senja do it) — costs
   nothing until it works.
5. **Integration content.** "Add an AI chatbot to Webflow/Framer/Shopify/WordPress in 2
   minutes" tutorials — high-intent, low-competition long-tail.
6. **The outage moment.** When a big provider has a public outage, ship a same-day post
   ("what to put on your status page during an X outage") — this category gets bursts of
   buyer attention exactly then.

## 5. Costs to operate (pre-revenue)

| Item | Monthly |
|---|---|
| OCI Always Free VM + Object Storage | $0 |
| Domain | ~$1 (amortized) |
| Anthropic API (100 free users) | ~$15–25 |
| Stripe | 2.9% + 30¢ of revenue only |
| Email (Brevo/Resend free tier) | $0 |
| **Total fixed** | **≈ $20/mo** |

Break-even is the **first Pro customer.**

## 6. Honest risks

- **Distribution is the whole game.** The product is table stakes; the comps won on SEO+launch
  execution. Budget 70% of time post-launch on distribution, not features.
- **Chatbase et al. could add uptime.** Moat is speed + the bundle price + niche focus. Ship
  the integration story hard in marketing.
- **AI cost drift.** Message metering is built in; margins survive 2× token-price error on Pro.
- **Retrieval quality ceiling.** MVP uses BM25 keyword retrieval (FTS5). Good for docs Q&A;
  the upgrade path (per-chunk embeddings via an embeddings API + hybrid scoring) slots into
  `lib/retrieval.ts` without schema changes. Do it when logs show unanswered questions.

## 7. Week-1 launch checklist

- [ ] Buy domain (e.g. usebeacon.app) + deploy on OCI (`deploy/DEPLOY.md`, ~30 min)
- [ ] Add `ANTHROPIC_API_KEY` (real AI answers) — console.anthropic.com
- [ ] Create Stripe products (Pro $49, Business $119) + webhook → paste 4 env vars
- [ ] Set up SMTP (Brevo free tier) for downtime alert emails
- [ ] Dogfood: run Beacon's own monitors + status page + support bot **on Beacon** — it's the demo
- [ ] Write 3 comparison pages + 1 "add a chatbot to your site" tutorial
- [ ] Prepare Product Hunt assets (angle: status-aware support bot); launch Tuesday–Thursday
- [ ] Post Show HN the same week; reply to every comment
- [ ] Add ?ref tracking to the badge links; watch signups per badge impression
