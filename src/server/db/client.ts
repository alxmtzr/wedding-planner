import "server-only";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

/** Opens a database, applies pragmas and runs pending migrations. */
export function openDatabase(file: string): { db: Db; sqlite: Database.Database } {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: process.env.MIGRATIONS_PATH ?? path.join(process.cwd(), "drizzle") });
  return { db, sqlite };
}

// Keep a single connection across hot reloads in development.
const globalForDb = globalThis as unknown as { __weddingDb?: { db: Db; sqlite: Database.Database } };

export function getConnection() {
  globalForDb.__weddingDb ??= openDatabase(
    process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "wedding.db"),
  );
  return globalForDb.__weddingDb;
}

export function getDb(): Db {
  return getConnection().db;
}
