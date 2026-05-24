import DatabaseConstructor, { type Database } from "better-sqlite3";
import type { AppConfig } from "../config.js";
import { ensureConfiguredPaths } from "../config.js";
import { runMigrations } from "./migrations.js";

export function openDatabase(config: AppConfig): Database {
  ensureConfiguredPaths(config);

  const db = new DatabaseConstructor(config.dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  runMigrations(db);

  return db;
}
