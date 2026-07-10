import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { workspaces } from "@/lib/db/schema";
import { getStripe, stripeEnabled, planForPrice } from "@/lib/gateways/stripe";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  if (!stripeEnabled() || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  const payload = await req.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      const workspaceId = session.metadata?.workspaceId;
      const plan = session.metadata?.plan;
      if (workspaceId && (plan === "pro" || plan === "business")) {
        db.update(workspaces)
          .set({
            plan,
            stripeSubscriptionId:
              typeof session.subscription === "string" ? session.subscription : null,
          })
          .where(eq(workspaces.id, workspaceId))
          .run();
      }
      break;
    }
    case "customer.subscription.updated": {
      const sub = event.data.object;
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
      const priceId = sub.items.data[0]?.price?.id;
      const plan = priceId ? planForPrice(priceId) : null;
      if (plan && (sub.status === "active" || sub.status === "trialing")) {
        db.update(workspaces)
          .set({ plan, stripeSubscriptionId: sub.id })
          .where(eq(workspaces.stripeCustomerId, customerId))
          .run();
      }
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
      db.update(workspaces)
        .set({ plan: "free", stripeSubscriptionId: null })
        .where(eq(workspaces.stripeCustomerId, customerId))
        .run();
      break;
    }
  }

  return NextResponse.json({ received: true });
}
