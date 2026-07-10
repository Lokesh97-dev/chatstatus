import { requireWorkspace } from "@/lib/services/workspace";
import { renameWorkspace } from "@/lib/actions";
import {
  Card,
  CardBody,
  CardHeader,
  PageTitle,
  Button,
  Input,
  Label,
} from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { session, workspace } = await requireWorkspace();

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
      </div>
    </div>
  );
}
