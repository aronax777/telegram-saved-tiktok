import type { Database } from "better-sqlite3";
import { loadConfig } from "../config.js";
import { openDatabase } from "../db/database.js";
import { logger } from "../utils/logger.js";

const TABLES_TO_CLEAR = [
  "link_analysis",
  "links",
  "telegram_messages",
  "events_log"
] as const;

function countRows(db: Database): Record<string, number> {
  return Object.fromEntries(
    TABLES_TO_CLEAR.map((table) => {
      const row = db.prepare(`select count(*) as count from ${table}`).get() as { count: number };
      return [table, row.count];
    })
  );
}

function clearDatabase(db: Database): Record<string, number> {
  const before = countRows(db);

  db.transaction(() => {
    db.prepare("delete from link_analysis").run();
    db.prepare("delete from links").run();
    db.prepare("delete from telegram_messages").run();
    db.prepare("delete from events_log").run();
    db.prepare("delete from app_state where key <> 'schema_version'").run();
    db.prepare(`
      delete from sqlite_sequence
      where name in ('link_analysis', 'links', 'telegram_messages', 'events_log')
    `).run();
  })();

  return before;
}

function main(): void {
  const config = loadConfig();
  const db = openDatabase(config);

  try {
    const deletedRows = clearDatabase(db);
    logger.info(`Cleared database at ${config.dbPath}`, deletedRows);
  } finally {
    db.close();
  }
}

try {
  main();
} catch (error) {
  logger.error("Database clear failed", error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
