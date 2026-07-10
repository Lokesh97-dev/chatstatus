import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { requireWorkspace } from "@/lib/services/workspace";
import { db } from "@/lib/db";
import { bots, sources, messages } from "@/lib/db/schema";
import { appUrl, plan } from "@/lib/config";
import { aiEnabled } from "@/lib/gateways/llm";
import {
  addCrawlSource,
  addTextSource,
  recrawlSource,
  deleteSource,
  updateBotSettings,
  deleteBot,
} from "@/lib/actions";
import { Chat } from "@/components/chat";
import { CopyButton } from "@/components/copy-button";
import {
  Card,
  CardBody,
  CardHeader,
  PageTitle,
  Button,
  Input,
  Label,
  Textarea,
  Badge,
  ErrorBanner,
} from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function BotDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { workspace } = await requireWorkspace();

  const bot = db.select().from(bots).where(eq(bots.id, id)).get();
  if (!bot || bot.workspaceId !== workspace.id) notFound();

  const sourceRows = db
    .select()
    .from(sources)
    .where(eq(sources.botId, bot.id))
    .orderBy(desc(sources.createdAt))
    .all();
  const logRows = db
    .select()
    .from(messages)
    .where(eq(messages.botId, bot.id))
    .orderBy(desc(messages.createdAt))
    .limit(30)
    .all();

  const embedSnippet = `<script src="${appUrl()}/widget.js" data-bot="${bot.id}" data-color="${bot.color}" defer></script>`;
  const badge = plan(workspace.plan).badge;

  return (
    <div>
      <PageTitle
        title={bot.name}
        subtitle={bot.siteUrl || "No website linked yet"}
        action={
          <a
            href={`/w/${bot.id}`}
            target="_blank"
            className="text-sm font-medium text-brand-600 hover:underline"
          >
            Open public chat page →
          </a>
        }
      />

      <div className="space-y-6">
        <ErrorBanner message={error} />
        {!aiEnabled() ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            Running in <strong>extractive mode</strong> — answers quote your docs directly. Set{" "}
            <code className="rounded bg-amber-100 px-1">ANTHROPIC_API_KEY</code> in .env to enable
            real AI answers.
          </div>
        ) : null}

        <Card>
          <CardHeader
            title="Install on your website"
            subtitle="Paste this one line before </body> — the chat bubble appears instantly."
            action={<CopyButton text={embedSnippet} />}
          />
          <CardBody>
            <pre className="overflow-x-auto rounded-md border border-white/10 bg-ink-950 px-4 py-3 font-mono text-xs leading-relaxed text-phosphor">
              {embedSnippet}
            </pre>
          </CardBody>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Card>
              <CardHeader
                title="Knowledge sources"
                subtitle="What this bot has learned from"
              />
              <CardBody className="space-y-3">
                {sourceRows.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No sources yet — add your website or paste content below.
                  </p>
                ) : (
                  sourceRows.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-800">
                          {s.type === "crawl" ? "🌐" : "📄"} {s.title}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {s.status === "ready"
                            ? `${s.pageCount} page${s.pageCount === 1 ? "" : "s"} indexed`
                            : s.status === "crawling"
                              ? "Crawling…"
                              : `Error: ${s.error}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {s.status === "error" ? <Badge color="red">error</Badge> : null}
                        {s.type === "crawl" ? (
                          <form action={recrawlSource}>
                            <input type="hidden" name="sourceId" value={s.id} />
                            <button className="rounded-md border border-gray-200 px-2 py-1 text-[11px] text-gray-600 hover:bg-gray-50">
                              Re-crawl
                            </button>
                          </form>
                        ) : null}
                        <form action={deleteSource}>
                          <input type="hidden" name="sourceId" value={s.id} />
                          <button className="rounded-md border border-red-100 px-2 py-1 text-[11px] text-red-500 hover:bg-red-50">
                            Delete
                          </button>
                        </form>
                      </div>
                    </div>
                  ))
                )}

                <div className="grid gap-4 border-t border-gray-100 pt-4">
                  <form action={addCrawlSource} className="flex items-end gap-2">
                    <input type="hidden" name="botId" value={bot.id} />
                    <div className="flex-1">
                      <Label>Crawl a website</Label>
                      <Input name="url" type="url" placeholder="https://docs.yourproduct.com" required />
                    </div>
                    <Button variant="secondary">Crawl</Button>
                  </form>
                  <form action={addTextSource} className="space-y-2">
                    <input type="hidden" name="botId" value={bot.id} />
                    <div>
                      <Label>Or paste content (FAQ, docs, policies)</Label>
                      <Input name="title" placeholder="Title, e.g. Refund policy" required />
                    </div>
                    <Textarea name="content" rows={4} placeholder="Paste the text…" required />
                    <Button variant="secondary">Add content</Button>
                  </form>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Settings" />
              <CardBody>
                <form action={updateBotSettings} className="grid gap-3">
                  <input type="hidden" name="botId" value={bot.id} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>Bot name</Label>
                      <Input name="name" defaultValue={bot.name} />
                    </div>
                    <div>
                      <Label>Brand color</Label>
                      <Input name="color" type="color" defaultValue={bot.color} className="h-9 !p-1" />
                    </div>
                  </div>
                  <div>
                    <Label>Website URL</Label>
                    <Input name="siteUrl" defaultValue={bot.siteUrl ?? ""} placeholder="https://yourproduct.com" />
                  </div>
                  <div>
                    <Label>Welcome message</Label>
                    <Input name="welcomeMessage" defaultValue={bot.welcomeMessage} />
                  </div>
                  <div className="flex items-center justify-between">
                    <Button>Save settings</Button>
                  </div>
                </form>
                <form
                  action={deleteBot}
                  className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4"
                >
                  <p className="text-xs text-gray-400">Deletes the bot, its sources and logs.</p>
                  <input type="hidden" name="botId" value={bot.id} />
                  <Button variant="danger">Delete bot</Button>
                </form>
              </CardBody>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="overflow-hidden">
              <CardHeader
                title="Playground"
                subtitle="Test your bot — exactly what visitors will see"
              />
              <div className="h-[480px]">
                <Chat
                  botId={bot.id}
                  botName={bot.name}
                  color={bot.color}
                  welcome={bot.welcomeMessage}
                  badge={badge}
                  compact
                />
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Recent conversations"
                subtitle="What your visitors are asking (last 30 messages)"
              />
              <CardBody className="max-h-80 space-y-2 overflow-y-auto">
                {logRows.length === 0 ? (
                  <p className="text-sm text-gray-500">No conversations yet.</p>
                ) : (
                  [...logRows].reverse().map((m) => (
                    <div key={m.id} className="rounded-lg border border-gray-100 px-3 py-2">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
                        {m.role === "user" ? "Visitor" : bot.name} ·{" "}
                        {m.createdAt.toLocaleString()}
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-sm text-gray-700">
                        {m.content.length > 300 ? m.content.slice(0, 300) + "…" : m.content}
                      </p>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
