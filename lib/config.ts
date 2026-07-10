// Central product configuration. Rename the product by changing APP_NAME.

export const APP_NAME = "Beacon";
export const APP_TAGLINE =
  "AI support chat, uptime monitoring & status pages — one tool";

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export type PlanId = "free" | "pro" | "business";

export interface Plan {
  id: PlanId;
  name: string;
  price: number; // USD / month
  bots: number;
  pagesPerBot: number;
  messagesPerMonth: number;
  monitors: number;
  minIntervalSec: number;
  statusPages: number;
  badge: boolean; // "Powered by Beacon" on widgets + status pages
  chatModel: string;
  highlights: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    price: 0,
    bots: 1,
    pagesPerBot: 30,
    messagesPerMonth: 40,
    monitors: 2,
    minIntervalSec: 300,
    statusPages: 1,
    badge: true,
    chatModel: "claude-haiku-4-5",
    highlights: [
      "1 AI chatbot (30 pages)",
      "40 AI messages / month",
      "2 uptime monitors, 5-min checks",
      "1 public status page",
      "In-app alerts",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price: 49,
    bots: 3,
    pagesPerBot: 500,
    messagesPerMonth: 3000,
    monitors: 20,
    minIntervalSec: 60,
    statusPages: 3,
    badge: false,
    chatModel: "claude-haiku-4-5",
    highlights: [
      "3 AI chatbots (500 pages each)",
      "3,000 AI messages / month",
      "20 monitors, 1-min checks",
      "3 status pages",
      "Email alerts, no branding",
    ],
  },
  business: {
    id: "business",
    name: "Business",
    price: 119,
    bots: 10,
    pagesPerBot: 2000,
    messagesPerMonth: 10000,
    monitors: 50,
    minIntervalSec: 30,
    statusPages: 100,
    badge: false,
    chatModel: "claude-opus-4-8",
    highlights: [
      "10 AI chatbots (2,000 pages each)",
      "10,000 AI messages / month",
      "Claude Opus answers (highest quality)",
      "50 monitors, 30-sec checks",
      "Unlimited status pages",
    ],
  },
};

export function plan(id: string | null | undefined): Plan {
  return PLANS[(id as PlanId) || "free"] ?? PLANS.free;
}

// How many consecutive failed checks open an incident
export const FAIL_THRESHOLD = 2;
// Days of check history to keep
export const CHECK_RETENTION_DAYS = 90;
