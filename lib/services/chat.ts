// The visitor-chat use case: rate-limit → resolve bot/workspace → quota →
// retrieve docs → read live status → meter + log → stream the answer.
// The HTTP route is a thin adapter over this module.
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bots, workspaces, statusPages, messages } from "@/lib/db/schema";
import { plan } from "@/lib/config";
import {
  buildSystemPrompt,
  fallbackAnswer,
  type ChatTurn,
  type MonitorStatusLine,
} from "@/lib/domain/prompt";
import { aiEnabled, streamText } from "@/lib/gateways/llm";
import { searchChunks, type RetrievedChunk } from "./retrieval";
import { workspaceStatusLines } from "./uptime";
import { messageQuota, incrementMessages } from "./metering";
import { allowRequest } from "./rate-limit";

export type { ChatTurn };

const MAX_QUESTION_CHARS = 2000;
const MAX_HISTORY_TURNS = 8;
const MAX_TURN_CHARS = 4000;

export interface ChatRequest {
  botId?: string;
  message?: string;
  history?: unknown;
  visitorId?: string;
  /** Caller identity for rate limiting (client IP). */
  clientIp: string;
}

export interface ChatSource {
  title: string;
  url: string;
}

export type ChatResult =
  | { ok: false; status: number; error: string; quotaExceeded?: boolean }
  | { ok: true; stream: ReadableStream<Uint8Array>; sources: ChatSource[] };

function sanitizeHistory(history: unknown): ChatTurn[] {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      (t): t is ChatTurn =>
        Boolean(t) &&
        (t.role === "user" || t.role === "assistant") &&
        typeof t.content === "string",
    )
    .slice(-MAX_HISTORY_TURNS)
    .map((t) => ({ role: t.role, content: t.content.slice(0, MAX_TURN_CHARS) }));
}

/** Streams the assistant answer as text deltas. */
async function* streamAnswer(input: {
  botName: string;
  botSiteUrl: string | null;
  workspacePlan: string;
  question: string;
  history: ChatTurn[];
  chunks: RetrievedChunk[];
  statusLines: MonitorStatusLine[];
  statusPageSlug: string | null;
}): AsyncGenerator<string> {
  if (!aiEnabled()) {
    yield fallbackAnswer(input.chunks, input.statusLines, input.statusPageSlug);
    return;
  }

  const system = buildSystemPrompt(
    { name: input.botName, siteUrl: input.botSiteUrl },
    input.chunks,
    input.statusLines,
    input.statusPageSlug,
  );

  yield* streamText({
    model: plan(input.workspacePlan).chatModel,
    system,
    turns: [...input.history, { role: "user", content: input.question }],
    maxTokens: 1024,
  });
}

export async function handleChatMessage(req: ChatRequest): Promise<ChatResult> {
  const question = (req.message || "").trim().slice(0, MAX_QUESTION_CHARS);
  if (!req.botId || !question) {
    return { ok: false, status: 400, error: "botId and message are required" };
  }

  if (!allowRequest(`${req.botId}:${req.clientIp}`)) {
    return {
      ok: false,
      status: 429,
      error: "Too many messages — please wait a minute and try again.",
    };
  }

  const bot = db.select().from(bots).where(eq(bots.id, req.botId)).get();
  if (!bot) return { ok: false, status: 404, error: "Bot not found" };
  const workspace = db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, bot.workspaceId))
    .get();
  if (!workspace) return { ok: false, status: 404, error: "Workspace not found" };

  const quota = messageQuota(workspace);
  if (!quota.allowed) {
    return {
      ok: false,
      status: 402,
      error: `This assistant has reached its monthly message limit (${quota.limit}).`,
      quotaExceeded: true,
    };
  }

  const visitorId = (req.visitorId || "anon").slice(0, 64);
  const history = sanitizeHistory(req.history);

  const retrieved = searchChunks(bot.id, question, 6);
  const statusLines = workspaceStatusLines(workspace.id);
  const pages = db
    .select()
    .from(statusPages)
    .where(eq(statusPages.workspaceId, workspace.id))
    .all();
  const preferred = pages.find((p) => p.botId === bot.id) ?? pages[0];

  // Meter + log the user message before streaming begins.
  incrementMessages(workspace.id);
  db.insert(messages)
    .values({
      botId: bot.id,
      visitorId,
      role: "user",
      content: question,
      createdAt: new Date(),
    })
    .run();

  const sources: ChatSource[] = Array.from(
    new Map(
      retrieved
        .filter((c) => c.url)
        .map((c) => [c.url as string, { title: c.title || c.url!, url: c.url! }]),
    ).values(),
  ).slice(0, 4);

  const encoder = new TextEncoder();
  let full = "";
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const delta of streamAnswer({
          botName: bot.name,
          botSiteUrl: bot.siteUrl,
          workspacePlan: workspace.plan,
          question,
          history,
          chunks: retrieved,
          statusLines,
          statusPageSlug: preferred?.slug ?? null,
        })) {
          full += delta;
          controller.enqueue(encoder.encode(delta));
        }
      } catch (err) {
        console.error("[chat] stream failed:", err);
        const msg = "\n\nSorry — something went wrong generating this answer. Please try again.";
        full += msg;
        controller.enqueue(encoder.encode(msg));
      } finally {
        db.insert(messages)
          .values({
            botId: bot.id,
            visitorId,
            role: "assistant",
            content: full,
            createdAt: new Date(),
          })
          .run();
        controller.close();
      }
    },
  });

  return { ok: true, stream, sources };
}
