import { requireWorkspace } from "@/lib/services/workspace";
import { PLANS, plan } from "@/lib/config";
import { messageQuota } from "@/lib/services/metering";
import { stripeEnabled } from "@/lib/gateways/stripe";
import { simulateSetPlan } from "@/lib/actions";
import { Card, CardBody, PageTitle, Badge, ErrorBanner } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; canceled?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { error, success } = await searchParams;
  const current = plan(workspace.plan);
  const quota = messageQuota(workspace);
  const stripeOn = stripeEnabled();

  return (
    <div>
      <PageTitle
        title="Billing"
        subtitle={`You're on the ${current.name} plan · ${quota.used} of ${quota.limit} AI messages used this month`}
      />

      <div className="space-y-4">
        <ErrorBanner message={error} />
        {success ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
            🎉 Subscription active — your new limits are live.
          </div>
        ) : null}
        {!stripeOn ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            Stripe isn't configured, so plan switching below is <strong>simulated</strong> for
            demo purposes. Set <code className="rounded bg-amber-100 px-1">STRIPE_*</code> vars in
            .env to charge real customers.
          </div>
        ) : null}

        <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200">
          <div
            className={`h-full rounded-full ${quota.used >= quota.limit ? "bg-red-500" : "bg-brand-500"}`}
            style={{ width: `${Math.min(100, (quota.used / quota.limit) * 100)}%` }}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {Object.values(PLANS).map((p) => {
            const isCurrent = p.id === current.id;
            return (
              <Card
                key={p.id}
                className={isCurrent ? "ring-2 ring-brand-500" : p.id === "pro" ? "border-brand-200" : ""}
              >
                <CardBody className="flex h-full flex-col">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">{p.name}</h2>
                    {isCurrent ? <Badge color="brand">current</Badge> : null}
                    {!isCurrent && p.id === "pro" ? <Badge color="amber">popular</Badge> : null}
                  </div>
                  <p className="mt-2 text-3xl font-bold tracking-tight">
                    ${p.price}
                    <span className="text-sm font-normal text-gray-400">/mo</span>
                  </p>
                  <ul className="mt-4 flex-1 space-y-1.5 text-sm text-gray-600">
                    {p.highlights.map((h) => (
                      <li key={h} className="flex gap-2">
                        <span className="text-emerald-500">✓</span> {h}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5">
                    {isCurrent ? (
                      <p className="text-center text-xs text-gray-400">Your plan</p>
                    ) : stripeOn && p.price > 0 ? (
                      <form action="/api/stripe/checkout" method="POST">
                        <input type="hidden" name="plan" value={p.id} />
                        <button className="w-full rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700">
                          Upgrade to {p.name}
                        </button>
                      </form>
                    ) : (
                      <form action={simulateSetPlan}>
                        <input type="hidden" name="plan" value={p.id} />
                        <button className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50">
                          {stripeOn ? "Switch to Free" : `Switch to ${p.name} (simulated)`}
                        </button>
                      </form>
                    )}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>

        <p className="text-xs text-gray-400">
          AI answer cost is covered by your plan. Fair use applies on Business (Opus answers) —
          see BUSINESS.md for the unit economics behind these limits.
        </p>
      </div>
    </div>
  );
}
