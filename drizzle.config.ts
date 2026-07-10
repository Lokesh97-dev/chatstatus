import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: "./data/beacon.db" },
  // chunks_fts is an FTS5 virtual table managed in lib/db/index.ts —
  // hide it (and its shadow tables) from drizzle-kit so push never drops it.
  tablesFilter: ["!chunks_fts*"],
});
