import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";

/**
 * Opens (creating if needed) the SQLite database and ensures the schema exists.
 * Uses Node's built-in `node:sqlite` — no native build step required.
 *
 * Three tables: `rules` (config), `alerts` (triggered alerts), and `events`
 * (every received event). All three are durable across restarts.
 */
export function createDb(filePath: string = config.dataFile): DatabaseSync {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const db = new DatabaseSync(filePath);

  // WAL improves concurrent read/write behavior for our single-writer process.
  db.exec("PRAGMA journal_mode = WAL;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS rules (
      id              TEXT PRIMARY KEY,
      name            TEXT NOT NULL,
      source          TEXT,            -- NULL = match any source
      metric          TEXT NOT NULL,
      operator        TEXT NOT NULL,
      threshold       REAL NOT NULL,
      cooldownSeconds REAL NOT NULL,
      enabled         INTEGER NOT NULL, -- 0/1
      createdAt       TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id             TEXT PRIMARY KEY,
      ruleId         TEXT NOT NULL,
      ruleName       TEXT NOT NULL,
      source         TEXT NOT NULL,
      metric         TEXT NOT NULL,
      value          REAL NOT NULL,
      operator       TEXT NOT NULL,
      threshold      REAL NOT NULL,
      eventTimestamp TEXT NOT NULL,
      triggeredAt    TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_alerts_triggeredAt ON alerts(triggeredAt);

    -- Event ids (e.g. evt-001) repeat across upstream reconnects, so the
    -- primary key is a surrogate autoincrement; the source id is kept as a column.
    CREATE TABLE IF NOT EXISTS events (
      seq        INTEGER PRIMARY KEY AUTOINCREMENT,
      id         TEXT NOT NULL,
      source     TEXT NOT NULL,
      metric     TEXT NOT NULL,
      value      REAL NOT NULL,
      timestamp  TEXT NOT NULL,
      receivedAt TEXT NOT NULL
    );
  `);

  return db;
}
