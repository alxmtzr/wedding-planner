import "server-only";
import type Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { todayIso } from "@/domain/dates";
import { getConnection } from "./db/client";

const KEEP_BACKUPS = 14;

/**
 * Creates a consistent snapshot of the SQLite database using `VACUUM INTO`
 * and prunes backups older than the latest `keep` files.
 */
export function runDatabaseBackup(
  sqlite: Database.Database,
  backupDir: string,
  dateStamp = todayIso(),
  keep = KEEP_BACKUPS,
): { file: string; removed: string[] } {
  fs.mkdirSync(backupDir, { recursive: true });
  const target = path.join(backupDir, `wedding-${dateStamp}.db`);
  if (fs.existsSync(target)) fs.unlinkSync(target);

  const escaped = target.replace(/'/g, "''");
  sqlite.exec(`VACUUM INTO '${escaped}'`);

  const files = fs
    .readdirSync(backupDir)
    .filter((f) => /^wedding-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .sort();

  const removed: string[] = [];
  while (files.length > keep) {
    const oldest = files.shift()!;
    const full = path.join(backupDir, oldest);
    fs.unlinkSync(full);
    removed.push(oldest);
  }

  return { file: target, removed };
}

/** Starts a daily background backup loop inside the Node server process. */
export function startDailyBackupScheduler(): void {
  const globalRef = globalThis as unknown as { __weddingBackupStarted?: boolean };
  if (globalRef.__weddingBackupStarted) return;
  globalRef.__weddingBackupStarted = true;

  const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "wedding.db");
  if (dbPath === ":memory:") return;
  const backupDir = path.join(path.dirname(dbPath), "backups");

  const runOnce = () => {
    try {
      const { sqlite } = getConnection();
      runDatabaseBackup(sqlite, backupDir);
    } catch (err) {
      console.error("[backup] Daily SQLite backup failed:", err);
    }
  };

  // Run an initial backup shortly after startup, then every 24 hours.
  setTimeout(runOnce, 10_000).unref();
  setInterval(runOnce, 24 * 60 * 60 * 1000).unref();
}
