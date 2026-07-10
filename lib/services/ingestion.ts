// Source ingestion pipeline: crawl (or accept pasted text) → chunk → index,
// tracking source status through the lifecycle. Called by server actions.
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { sources } from "@/lib/db/schema";
import { newId } from "@/lib/domain/ids";
import { crawlSite } from "./crawler";
import { indexSourceContent } from "./retrieval";

/** Create a crawl source for a bot and index the site's pages into it. */
export async function runCrawl(botId: string, url: string, maxPages: number): Promise<void> {
  const sourceId = newId("src");
  db.insert(sources)
    .values({
      id: sourceId,
      botId,
      type: "crawl",
      url,
      title: url,
      status: "crawling",
      createdAt: new Date(),
    })
    .run();
  try {
    const pages = await crawlSite(url, maxPages);
    if (pages.length === 0) throw new Error("No readable pages found at that URL");
    indexSourceContent(botId, sourceId, pages);
    db.update(sources)
      .set({ status: "ready", pageCount: pages.length, error: null })
      .where(eq(sources.id, sourceId))
      .run();
  } catch (err) {
    db.update(sources)
      .set({
        status: "error",
        error: err instanceof Error ? err.message : "Crawl failed",
      })
      .where(eq(sources.id, sourceId))
      .run();
  }
}

/** Re-crawl an existing crawl source in place. */
export async function refreshCrawlSource(
  src: { id: string; botId: string; url: string },
  maxPages: number,
): Promise<void> {
  db.update(sources).set({ status: "crawling" }).where(eq(sources.id, src.id)).run();
  try {
    const pages = await crawlSite(src.url, maxPages);
    indexSourceContent(src.botId, src.id, pages);
    db.update(sources)
      .set({ status: "ready", pageCount: pages.length, error: null })
      .where(eq(sources.id, src.id))
      .run();
  } catch (err) {
    db.update(sources)
      .set({ status: "error", error: err instanceof Error ? err.message : "Crawl failed" })
      .where(eq(sources.id, src.id))
      .run();
  }
}

/** Index a pasted-text source for a bot. Returns the chunk count. */
export function addPastedTextSource(
  bot: { id: string; siteUrl: string | null },
  title: string,
  content: string,
): void {
  const sourceId = newId("src");
  db.insert(sources)
    .values({
      id: sourceId,
      botId: bot.id,
      type: "text",
      title,
      status: "ready",
      createdAt: new Date(),
    })
    .run();
  const n = indexSourceContent(bot.id, sourceId, [
    { url: bot.siteUrl || "", title, text: content },
  ]);
  db.update(sources).set({ pageCount: n }).where(eq(sources.id, sourceId)).run();
}
