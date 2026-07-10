// Anthropic adapter — the only file that talks to the LLM API.
import Anthropic from "@anthropic-ai/sdk";
import { APP_NAME } from "@/lib/config";
import type { ChatTurn } from "@/lib/domain/prompt";

export function aiEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const g = globalThis as unknown as { __anthropic?: Anthropic };
function client(): Anthropic {
  if (!g.__anthropic) g.__anthropic = new Anthropic();
  return g.__anthropic;
}

/** Streams completion text deltas for a system prompt + conversation. */
export async function* streamText(input: {
  model: string;
  system: string;
  turns: ChatTurn[];
  maxTokens: number;
}): AsyncGenerator<string> {
  const stream = client().messages.stream({
    model: input.model,
    max_tokens: input.maxTokens,
    system: input.system,
    messages: input.turns.map((t) => ({ role: t.role, content: t.content })),
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }

  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") {
    yield "\n\nSorry — I can't help with that request.";
  }
}

export function aiModeDescription(): string {
  return aiEnabled()
    ? "AI answers enabled"
    : `Extractive mode — set ANTHROPIC_API_KEY to enable real AI answers via ${APP_NAME}`;
}
