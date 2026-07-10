import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bots, workspaces } from "@/lib/db/schema";
import { plan } from "@/lib/config";
import { Chat } from "@/components/chat";

export const dynamic = "force-dynamic";

export default async function PublicChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ botId: string }>;
  searchParams: Promise<{ embed?: string }>;
}) {
  const { botId } = await params;
  const { embed } = await searchParams;

  const bot = db.select().from(bots).where(eq(bots.id, botId)).get();
  if (!bot) notFound();
  const ws = db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, bot.workspaceId))
    .get();
  if (!ws) notFound();
  const badge = plan(ws.plan).badge;

  if (embed === "1") {
    return (
      <div className="h-dvh">
        <Chat
          botId={bot.id}
          botName={bot.name}
          color={bot.color}
          welcome={bot.welcomeMessage}
          badge={badge}
          compact
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-gray-100 p-4">
      <div className="h-[640px] w-full max-w-md">
        <Chat
          botId={bot.id}
          botName={bot.name}
          color={bot.color}
          welcome={bot.welcomeMessage}
          badge={badge}
        />
      </div>
    </div>
  );
}
