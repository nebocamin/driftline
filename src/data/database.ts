import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";

const database = openDatabaseSync("driftline.db");
let ready: Promise<void> | null = null;

export function getDatabase(): SQLiteDatabase {
  return database;
}

export function initDatabase(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await database.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS identity (
          slot INTEGER PRIMARY KEY CHECK (slot = 1),
          device_id TEXT NOT NULL,
          name TEXT NOT NULL,
          network_address TEXT,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS contacts (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          address TEXT NOT NULL UNIQUE,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS conversations (
          id TEXT PRIMARY KEY,
          contact_id TEXT NOT NULL UNIQUE REFERENCES contacts(id),
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL REFERENCES conversations(id),
          body TEXT NOT NULL,
          direction TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          read_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS messages_by_conversation ON messages(conversation_id, created_at);
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
      const columns = await database.getAllAsync<{ name: string }>("PRAGMA table_info(identity)");
      if (!columns.some((column) => column.name === "network_address")) {
        await database.execAsync("ALTER TABLE identity ADD COLUMN network_address TEXT;");
      }
    })();
  }
  return ready;
}
