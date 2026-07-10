import { db, sqlite } from "@/lib/db";
import { chunks } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { chunkText, type CrawledPage } from "@/lib/domain/content";

export interface RetrievedChunk {
  chunkId: number;
  content: string;
  url: string | null;
  title: string | null;
  score: number;
}

/** Replace a source's indexed content with freshly crawled/pasted pages. */
export function indexSourceContent(
  botId: string,
  sourceId: string,
  pages: CrawledPage[],
): number {
  deleteSourceChunks(sourceId);

  const insertChunk = sqlite.prepare(
    `INSERT INTO chunks (bot_id, source_id, url, title, content, idx) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertFts = sqlite.prepare(
    `INSERT INTO chunks_fts (content, chunk_id, bot_id) VALUES (?, ?, ?)`,
  );

  let count = 0;
  const tx = sqlite.transaction(() => {
    for (const page of pages) {
      const parts = chunkText(page.text);
      parts.forEach((content, idx) => {
        const info = insertChunk.run(botId, sourceId, page.url, page.title, content, idx);
        insertFts.run(content, Number(info.lastInsertRowid), botId);
        count++;
      });
    }
  });
  tx();
  return count;
}

export function deleteSourceChunks(sourceId: string): void {
  sqlite
    .prepare(
      `DELETE FROM chunks_fts WHERE chunk_id IN (SELECT id FROM chunks WHERE source_id = ?)`,
    )
    .run(sourceId);
  db.delete(chunks).where(eq(chunks.sourceId, sourceId)).run();
}

export function deleteBotChunks(botId: string): void {
  sqlite.prepare(`DELETE FROM chunks_fts WHERE bot_id = ?`).run(botId);
  db.delete(chunks).where(eq(chunks.botId, botId)).run();
}

/** Escape user input into an FTS5 OR-of-terms query. */
function toFtsQuery(query: string): string {
  return query
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter((t) => t.length > 1)
    .slice(0, 12)
    .map((t) => `"${t}"`)
    .join(" OR ");
}

/** BM25 top-k retrieval for a bot. Lower bm25 = better; returned ascending. */
export function searchChunks(botId: string, query: string, limit = 6): RetrievedChunk[] {
  const fts = toFtsQuery(query);
  if (!fts) return [];
  const rows = sqlite
    .prepare(
      `SELECT f.chunk_id AS chunkId, f.content AS content, bm25(chunks_fts) AS score,
              c.url AS url, c.title AS title
         FROM chunks_fts f
         JOIN chunks c ON c.id = f.chunk_id
        WHERE chunks_fts MATCH ? AND f.bot_id = ?
        ORDER BY score
        LIMIT ?`,
    )
    .all(fts, botId, limit) as RetrievedChunk[];
  return rows;
}
