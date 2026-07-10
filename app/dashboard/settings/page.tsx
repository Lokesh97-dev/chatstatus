import { requireWorkspace } from "@/lib/services/workspace";
import { renameWorkspace } from "@/lib/actions";
import { aiEnabled } from "@/lib/gateways/llm";
import { stripeEnabled } from "@/lib/gateways/stripe";
import { emailEnabled } from "@/lib/services/notifications";
import { appUrl } from "@/lib/config";
import {
  Card,
  CardBody,
  CardHeader,
  PageTitle,
  Button,
  Input,
  Label,
  Badge,
} from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { session, workspace } = await requireWorkspace();

  const integrations = [
    {
      name: "Anthropic (AI answers)",
      on: aiEnabled(),
      hint: "ANTHROPIC_API_KEY",
    },
    { name: "Stripe (payments)", on: stripeEnabled(), hint: "STRIPE_SECRET_KEY + price IDs" },
    { name: "SMTP (email alerts)", on: emailEnabled(), hint: "SMTP_HOST etc." },
  ];

  return (
    <div>
      <PageTitle title="Settings" />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Workspace" />
          <CardBody>
            <form action={renameWorkspace} className="flex items-end gap-2">
              <div className="max-w-sm flex-1">
                <Label>Workspace name</Label>
                <Input name="name" defaultValue={workspace.name} />
              </div>
              <Button variant="secondary">Save</Button>
            </form>
            <p className="mt-3 text-xs text-gray-400">
              Signed in as {session.user.email} · Workspace ID {workspace.id}
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Integrations"
            subtitle={`Configured via environment variables on the server (${appUrl()})`}
          />
          <CardBody className="space-y-2">
            {integrations.map((i) => (
              <div
                key={i.name}
                className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-gray-800">{i.name}</p>
                  <p className="text-[11px] text-gray-400">{i.hint}</p>
                </div>
                <Badge color={i.on ? "green" : "gray"}>{i.on ? "configured" : "not set"}</Badge>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
