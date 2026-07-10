import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { workspaces } from "@/lib/db/schema";
import { getWorkspaceForUser } from "@/lib/services/workspace";
import { getStripe, stripeEnabled, priceForPlan } from "@/lib/gateways/stripe";
import { appUrl, type PlanId, PLANS } from "@/lib/config";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.redirect(`${appUrl()}/login`, 303);

  if (!stripeEnabled()) {
    return NextResponse.redirect(
      `${appUrl()}/dashboard/billing?error=${encodeURIComponent("Stripe is not configured")}`,
      303,
    );
  }

  const form = await req.formData();
  const planId = String(form.get("plan")) as PlanId;
  const price = priceForPlan(planId);
  if (!price || !PLANS[planId]) {
    return NextResponse.redirect(
      `${appUrl()}/dashboard/billing?error=${encodeURIComponent("Unknown plan")}`,
      303,
    );
  }

  const workspace = getWorkspaceForUser(session.user.id, session.user.name);
  const stripe = getStripe();

  let customerId = workspace.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: session.user.email,
      metadata: { workspaceId: workspace.id },
    });
    customerId = customer.id;
    db.update(workspaces)
      .set({ stripeCustomerId: customerId })
      .where(eq(workspaces.id, workspace.id))
      .run();
  }

  const checkout = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price, quantity: 1 }],
    success_url: `${appUrl()}/dashboard/billing?success=1`,
    cancel_url: `${appUrl()}/dashboard/billing?canceled=1`,
    metadata: { workspaceId: workspace.id, plan: planId },
  });

  return NextResponse.redirect(checkout.url!, 303);
}
