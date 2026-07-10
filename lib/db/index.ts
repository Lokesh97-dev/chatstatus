import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

// Single shared connection across Next.js hot reloads / route handlers.
const g = globalThis as unknown as {
  __beaconSqlite?: Database.Database;
  __beaconDb?: BetterSQLite3Database<typeof schema>;
};

function createConnection(): Database.Database {
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const conn = new Database(path.join(dataDir, "beacon.db"));
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");
  // Full-text index for RAG retrieval. Standalone FTS5 table; chunk_id/bot_id
  // are stored unindexed for filtering + joins back to `chunks`.
  conn.exec(
    `CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts
     USING fts5(content, chunk_id UNINDEXED, bot_id UNINDEXED, tokenize='porter unicode61')`,
  );
  // Self-heal: if the FTS index ever gets out of sync with `chunks`
  // (e.g. a schema tool recreated tables), rebuild it from source rows.
  try {
    const fts = conn.prepare(`SELECT COUNT(*) AS n FROM chunks_fts`).get() as { n: number };
    const src = conn.prepare(`SELECT COUNT(*) AS n FROM chunks`).get() as { n: number };
    if (fts.n !== src.n) {
      conn.prepare(`DELETE FROM chunks_fts`).run();
      conn
        .prepare(
          `INSERT INTO chunks_fts (content, chunk_id, bot_id)
           SELECT content, id, bot_id FROM chunks`,
        )
        .run();
      console.log(`[db] rebuilt FTS index (${src.n} chunks)`);
    }
  } catch {
    // `chunks` doesn't exist yet (first boot before db:push) — nothing to heal.
  }
  return conn;
}

export const sqlite: Database.Database = g.__beaconSqlite ?? createConnection();
if (!g.__beaconSqlite) g.__beaconSqlite = sqlite;

export const db: BetterSQLite3Database<typeof schema> =
  g.__beaconDb ?? drizzle(sqlite, { schema });
if (!g.__beaconDb) g.__beaconDb = db;

export { schema };
