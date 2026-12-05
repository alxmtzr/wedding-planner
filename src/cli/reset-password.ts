/**
 * CLI tool to reset a user's password inside the running container:
 *   docker exec wedding-planner node dist-cli/reset-password.js <username> <new-password>
 */
import { resetUserPassword } from "../server/auth";
import { openDatabase } from "../server/db/client";
import path from "node:path";

async function main() {
  const [, , username, newPassword] = process.argv;
  if (!username || !newPassword) {
    console.error("Usage: node reset-password.js <username> <new-password>");
    process.exit(1);
  }
  const dbFile = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "wedding.db");
  const { db, sqlite } = openDatabase(dbFile);
  try {
    await resetUserPassword(db, username, newPassword);
    console.log(`Password updated for @${username.trim().toLowerCase()} (sessions cleared).`);
  } finally {
    sqlite.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
