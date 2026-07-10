import Link from "next/link";
import { desc, eq, count } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { bots, chunks, messages } from "@/lib/db/schema";
import { plan } from "@/lib/config";
import { createBot } from "@/lib/actions";
import {
  Card,
  CardBody,
  PageTitle,
  Button,
  Input,
  Label,
  EmptyState,
  ErrorBanner,
  Badge,
} from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function BotsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { error } = await searchParams;
  const p = plan(workspace.plan);

  const rows = db
    .select()
    .from(bots)
    .where(eq(bots.workspaceId, workspace.id))
    .orderBy(desc(bots.createdAt))
    .all();

  const stats = rows.map((b) => ({
    bot: b,
    chunkCount: db.select({ n: count() }).from(chunks).where(eq(chunks.botId, b.id)).get()!.n,
    messageCount: db
      .select({ n: count() })
      .from(messages)
      .where(eq(messages.botId, b.id))
      .get()!.n,
  }));

  return (
    <div>
      <PageTitle
        title="Chatbots"
        subtitle={`${rows.length} of ${p.bots} bots on the ${p.name} plan`}
      />
      <div className="space-y-4">
        <ErrorBanner message={error} />

        <Card>
          <CardBody>
            <h2 className="text-sm font-semibold">Create a chatbot</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Give it your website URL and we'll crawl up to {p.pagesPerBot} pages to train it.
              This can take a minute for larger sites.
            </p>
            <form action={createBot} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1.4fr_auto]">
              <div>
                <Label>Bot name</Label>
                <Input name="name" placeholder="Support Bot" required maxLength={60} />
              </div>
              <div>
                <Label>Website to learn from (optional)</Label>
                <Input name="siteUrl" placeholder="https://yourproduct.com" type="url" />
              </div>
              <div className="flex items-end">
                <Button>Create bot</Button>
              </div>
            </form>
          </CardBody>
        </Card>

        {rows.length === 0 ? (
          <EmptyState
            title="No chatbots yet"
            hint="Create one above — paste your website URL and Beacon builds an AI assistant trained on your content."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {stats.map(({ bot, chunkCount, messageCount }) => (
              <Link key={bot.id} href={`/dashboard/bots/${bot.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardBody>
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-full text-sm text-white"
                        style={{ backgroundColor: bot.color }}
                      >
                        💬
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">{bot.name}</p>
                        <p className="truncate text-xs text-gray-500">
                          {bot.siteUrl || "No website linked"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Badge>{chunkCount} indexed chunks</Badge>
                      <Badge>{messageCount} messages</Badge>
                    </div>
                  </CardBody>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
