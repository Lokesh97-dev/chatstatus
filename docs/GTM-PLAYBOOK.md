# Beacon — Go-to-Market Playbooks

Step-by-step execution guides for every lever in [BUSINESS.md](../BUSINESS.md). Each playbook
is self-contained: goal, prerequisites, numbered steps, what "done" looks like, and the metric
that tells you whether it's working. Work them roughly in order — each one feeds the next.

---

## Playbook 0 — Product readiness (do first, ~half a day)

**Goal:** every visitor who lands on the product sees it working at full strength. Marketing
before this is wasted traffic.

1. Add `ANTHROPIC_API_KEY` to `/opt/beacon/.env` (console.anthropic.com → API keys). Restart:
   `sudo systemctl restart beacon`. Verify: open your own chat widget and ask a question — the
   answer should be conversational, not an excerpt dump.
2. Create the Stripe products (dashboard.stripe.com → Products):
   - "Beacon Pro" — recurring, $49/month → copy the price ID into `STRIPE_PRICE_PRO`
   - "Beacon Business" — recurring, $119/month → `STRIPE_PRICE_BUSINESS`
   - Developers → Webhooks → Add endpoint: `https://yourdomain.com/api/stripe/webhook`,
     events: `checkout.session.completed`, `customer.subscription.updated`,
     `customer.subscription.deleted` → copy the signing secret into `STRIPE_WEBHOOK_SECRET`
   - Paste `STRIPE_SECRET_KEY` from API keys. Restart. Verify: Billing page now shows real
     "Upgrade" buttons (not "simulated").
3. Set up SMTP on Brevo's free tier (brevo.com → SMTP & API): paste `SMTP_HOST`, `SMTP_PORT`,
   `SMTP_USER`, `SMTP_PASS`, and a real `ALERT_FROM` address. Verify: pause a monitor target
   and confirm the downtime email arrives.
4. Dogfood: delete the seeded demo monitors (they point at localhost), add real monitors for
   your own site, publish your own status page, and embed your own support bot on the landing
   page. Your production instance **is** the demo.
5. Start the Google Business Profile API access application now (console.cloud.google.com) —
   it takes days to weeks and gates the review-reply feature's launch.

**Done when:** a stranger can sign up, train a bot, add a monitor, get an alert email, and pay
— with zero "not configured" seams.

---

## Playbook 1 — SEO on uptime intent (the wedge)

**Goal:** capture people searching for free uptime monitoring and status pages — the highest
volume, weakest-content searches in this category — then upsell the AI chatbot in-product.

**Prereq:** Playbook 0.

1. Pick the first three comparison pages and write them (1,200–1,800 words each):
   - "Beacon vs UptimeRobot" — angle: same free monitoring, plus an AI support bot that knows
     your uptime status.
   - "Beacon vs Chatbase" — angle: same AI chatbot, plus it stops hallucinating during outages.
   - "Beacon vs Better Stack" — angle: the small-team bundle at a fraction of the price.
2. Structure every comparison page the same way: honest feature table (concede what the
   competitor does better), pricing table, "who should pick which" section, one CTA to the
   free tier. Honesty ranks and converts; puffery does neither.
3. Add each page under `/compare/<competitor>` on the marketing site. Internal-link them from
   the landing page footer.
4. Write two programmatic/long-tail pages: "free status page for indie hackers" and "uptime
   monitoring for Shopify apps" — thin competition, exact-match intent.
5. Submit the sitemap in Google Search Console; request indexing on each new page.
6. Repeat: one new comparison or long-tail page per week. Ideas queue: "UptimeRobot
   alternative", "Statuspage alternative free", "Instatus vs Beacon", "add chatbot to docs".

**Done when:** 6+ pages indexed. **Metric:** organic impressions/clicks per page in Search
Console, checked monthly; a comparison page that gets clicks but no signups needs a better CTA,
one with no impressions needs a better title/H1.

---

## Playbook 2 — The badge loop

**Goal:** every free widget and status page recruits the next customer — in front of exactly
your buyer (people who run websites).

1. Add `?ref=badge` (or `?ref=status` / `?ref=widget` to distinguish surfaces) to the
   "Powered by Beacon" link URLs in the widget and status-page footers.
2. Log the `ref` query param on landing-page visits (a one-line addition to the landing page
   or a lightweight analytics tool — Plausible/Umami both work on the free tier).
3. Never weaken the loop: the badge stays on Free forever, is removed on paid (that's the
   upsell), and any redesign keeps it legible.
4. Monthly: count `ref=badge` visits → signups. This is the loop's conversion rate; it
   compounds with every free customer who deploys a widget.

**Done when:** ref tracking is live. **Metric:** badge-attributed signups per month — this
number should grow superlinearly with total free users; if it's flat, the badge isn't visible
enough.

---

## Playbook 3 — Launches (Product Hunt, Hacker News, communities)

**Goal:** a concentrated traffic + backlink burst that seeds the SEO flywheel and the first
100 free users.

**Prereq:** Playbooks 0–2 (launch traffic must land on a finished product with tracking).

1. Prepare assets one week out:
   - 60-second demo video/GIF: a monitor goes down → the status page flips → **the chatbot
     honestly tells a visitor about the outage**. That last beat is the whole pitch.
   - Tagline: "Your support bot finally knows when you're down."
   - 4–6 gallery screenshots (dashboard, widget, status page, the outage answer).
2. Product Hunt: launch Tuesday–Thursday, 12:01 AM PT. First comment = founder story: why
   bundling support chat with uptime monitoring, and the hallucination problem it solves.
   Reply to every comment all day.
3. Same week, Show HN: title "Show HN: Beacon – AI support chat that reads your uptime
   monitors". Text post, technical and honest (stack, the SQLite/one-VM architecture, unit
   economics). HN rewards candor about tradeoffs. Reply to everything.
4. Same week: Indie Hackers product post + milestone thread; r/SaaS and r/selfhosted posts
   framed as founder story / architecture writeup respectively, never as an ad.
5. Capture every backlink these generate (they feed Playbook 1's domain authority).
6. Within 48h of each launch, email every signup personally: "what almost stopped you from
   signing up?" — this is the cheapest product-marketing research you'll ever get.

**Done when:** all four channels launched in one week. **Metric:** signups per channel (check
`ref`/UTM), and the activation rate (created a bot AND a monitor) of the launch cohort.

---

## Playbook 4 — Affiliates at 30% recurring

**Goal:** let people with audiences sell for you, at zero upfront cost.

**Prereq:** Stripe live, ~50+ paying customers so payouts are worth an affiliate's time.
Don't run this play first — it converts existing demand, it doesn't create it.

1. Pick a platform that sits on Stripe: Rewardful or Tolt (both ~$49/mo — start when the math
   covers it) — they handle links, attribution, and payouts.
2. Terms: 30% recurring for 12 months, 60-day cookie, payouts via PayPal/Wise monthly, $25
   minimum payout.
3. Create `/affiliates` page: the math ("refer 7 Pro customers = $100+/mo recurring"), the
   terms, the signup link.
4. Recruit the first 10 by hand: creators who write/YouTube about uptime tools, no-code, and
   indie SaaS stacks. Personal email, free Business account included.
5. Give affiliates assets: the demo GIF, three ready-made post angles (the outage-honesty
   angle, the bundle-price angle, the 2-minute-setup angle).

**Done when:** first affiliate-attributed conversion. **Metric:** affiliate MRR and % of new
MRR from affiliates (healthy: 10–25%).

---

## Playbook 5 — Integration content

**Goal:** own the long-tail of "add a chatbot to <platform>" searches where buying intent is
explicit and competition is thin.

1. Order of platforms by audience size × ease: Webflow, WordPress, Shopify, Framer, Carrd,
   Notion-site builders (Super/Potion).
2. Each tutorial is the same recipe (≤800 words): 2-minute promise in the title → paste the
   `<script>` snippet → platform-specific "where to paste it" screenshots → what the widget
   looks like → one CTA. Publish under `/guides/<platform>`.
3. Record a ≤3-minute screen capture per tutorial; upload to YouTube with the same title
   (YouTube is a second search engine for exactly these queries).
4. Where the platform has a marketplace/directory (Webflow, Shopify app store), investigate a
   listing — even a thin one captures in-platform search. (Shopify requires an app wrapper —
   defer until a real Shopify customer asks.)
5. One tutorial per week after the first batch of three.

**Done when:** 6 guides live. **Metric:** organic entries to `/guides/*` and their
signup-conversion rate (these pages convert far above comparison pages — intent is "how do I
install" not "what should I pick").

---

## Playbook 6 — The outage moment

**Goal:** show up with useful content in the hours when the entire market is thinking about
status pages at once.

1. Pre-write the template now (don't wait for the outage): "What to put on your status page
   during the ___ outage" — structure: acknowledge fast / say what you know / update cadence /
   post-mortem promise, plus how the ___ outage affects downstream services, with a Beacon
   status-page CTA.
2. Set alerts so you hear about big outages within minutes: follow @cloudflare/@awscloud
   status accounts, subscribe to their status-page RSS in a feed reader.
3. When a major provider (AWS, Cloudflare, Stripe, GitHub, OpenAI) has a public outage: fill
   the template's blanks and publish within 2 hours. Speed beats polish.
4. Post the link to the HN/r/webdev/r/devops threads that already exist about the outage —
   as a genuinely useful answer to "what do I tell my users," not an ad.
5. After the dust settles, update the post with the provider's own post-mortem link — it keeps
   ranking for "<provider> outage <year>" searches for months.

**Done when:** template drafted and alerts set (before any outage). **Metric:** traffic spike
per outage post and signups within 72h of publishing.

---

## Playbook 7 — Google review replies as a second wedge (when API approval lands)

**Goal:** open a second customer segment — local/SMB businesses who care about Google reviews,
not uptime — using the feature shipped in `/dashboard/reviews`.

**Prereq:** Google Business Profile API approval granted, feature verified against your own
test listing.

1. Verify end-to-end against a team-controlled Business Profile listing (never a customer's
   first): connect → sync → draft → approve → confirm the reply appears on Google Maps.
2. Add a landing section/page: "AI replies to your Google reviews — you approve every one."
   The approval-first flow is the trust message; lead with it.
3. Write the comparison/long-tail set for this wedge: "AI Google review reply generator",
   "how to reply to negative Google reviews" (template post with AI CTA), "respond to Google
   reviews automatically".
4. Update the Pro plan marketing bullets everywhere (landing pricing table already lists it —
   mirror it in comparison pages and launch copy).
5. Mini-launch: a "Beacon 1.1" Product Hunt update + posts in local-business/agency
   communities (r/smallbusiness, agency Slacks) — agencies managing many clients' reviews are
   a natural Business-tier buyer.

**Done when:** first customer connects a real Business Profile. **Metric:** signups citing
review replies (ask in onboarding: "what brought you here?") and Pro conversions from the
review-focused pages.

---

## Operating cadence (put it in the calendar)

| Cadence | Do |
|---|---|
| Daily (launch weeks only) | Reply to every comment/thread within an hour |
| Weekly | Ship 1 content piece (Playbook 1 or 5); email new signups the "what almost stopped you" question |
| Monthly | Review metrics: badge signups, organic clicks, free→paid %, affiliate MRR; kill or double down per page |
| Always | 70% of post-launch time on distribution, 30% on product (BUSINESS.md §6 — distribution is the whole game) |
