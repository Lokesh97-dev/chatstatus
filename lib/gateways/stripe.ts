// Stripe adapter — client construction and plan↔price mapping.
import Stripe from "stripe";
import type { PlanId } from "@/lib/config";

export function stripeEnabled(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_PRICE_PRO &&
      process.env.STRIPE_PRICE_BUSINESS,
  );
}

const g = globalThis as unknown as { __stripe?: Stripe };
export function getStripe(): Stripe {
  if (!g.__stripe) g.__stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  return g.__stripe;
}

export function priceForPlan(planId: PlanId): string | null {
  if (planId === "pro") return process.env.STRIPE_PRICE_PRO || null;
  if (planId === "business") return process.env.STRIPE_PRICE_BUSINESS || null;
  return null;
}

export function planForPrice(priceId: string): PlanId | null {
  if (priceId === process.env.STRIPE_PRICE_PRO) return "pro";
  if (priceId === process.env.STRIPE_PRICE_BUSINESS) return "business";
  return null;
}
