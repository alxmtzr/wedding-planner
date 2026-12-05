import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { count, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { recordAudit, type Actor } from "./audit";
import { getDb, type Db } from "./db/client";
import { sessions, users } from "./db/schema";

export const SESSION_COOKIE = "wp_session";
const SESSION_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SessionUser extends Actor {
  lastProjectId: string | null;
}

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 4) throw new Error("Password must be at least 4 characters");
  return hash(password);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

export function countUsers(db: Db = getDb()): number {
  const row = db.select({ n: count() }).from(users).get();
  return row?.n ?? 0;
}

export function listUsers(db: Db = getDb()): SessionUser[] {
  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      locale: users.locale,
      lastProjectId: users.lastProjectId,
    })
    .from(users)
    .all();
}

export interface CreateUserInput {
  username: string;
  displayName: string;
  password: string;
  locale?: "de" | "en";
  actorId?: string | null;
}

/** Creates a user account. Used by initial setup and by account management in settings. */
export async function createUser(db: Db, input: CreateUserInput): Promise<SessionUser> {
  const username = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,32}$/.test(username)) {
    throw new Error("Invalid username");
  }
  const displayName = input.displayName.trim() || username;
  const passwordHash = await hashPassword(input.password);
  const id = crypto.randomUUID();
  const locale = input.locale ?? "de";

  db.transaction((tx) => {
    tx.insert(users)
      .values({ id, username, displayName, passwordHash, locale })
      .run();
    recordAudit(tx, {
      userId: input.actorId ?? id,
      entity: "user",
      entityId: id,
      action: "create",
      summary: `${displayName} (@${username})`,
    });
  });

  return { id, username, displayName, locale, lastProjectId: null };
}

/** Creates the very first account; throws if any user already exists. */
export async function setupFirstUser(db: Db, input: Omit<CreateUserInput, "actorId">): Promise<SessionUser> {
  if (countUsers(db) > 0) throw new Error("Setup already completed");
  return createUser(db, input);
}

export function createSession(db: Db, userId: string, now = new Date()): { token: string; expiresAt: Date } {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * DAY_MS);
  db.insert(sessions)
    .values({ id: token, userId, expiresAt: expiresAt.toISOString() })
    .run();
  return { token, expiresAt };
}

/** Validates a session token, extends its expiry (rolling 365d), and returns the user. */
export function validateSession(db: Db, token: string, now = new Date()): SessionUser | null {
  const row = db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      locale: users.locale,
      lastProjectId: users.lastProjectId,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, token))
    .get();

  if (!row) return null;
  const expiry = new Date(row.expiresAt);
  if (expiry.getTime() <= now.getTime()) {
    db.delete(sessions).where(eq(sessions.id, token)).run();
    return null;
  }
  // Refresh expiry if more than 7 days have elapsed since last refresh.
  if (expiry.getTime() - now.getTime() < (SESSION_DAYS - 7) * DAY_MS) {
    const nextExpiry = new Date(now.getTime() + SESSION_DAYS * DAY_MS);
    db.update(sessions)
      .set({ expiresAt: nextExpiry.toISOString() })
      .where(eq(sessions.id, token))
      .run();
  }
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    locale: row.locale,
    lastProjectId: row.lastProjectId,
  };
}

export function deleteSession(db: Db, token: string): void {
  db.delete(sessions).where(eq(sessions.id, token)).run();
}

export async function authenticateUser(
  db: Db,
  username: string,
  password: string,
): Promise<SessionUser | null> {
  const normalized = username.trim().toLowerCase();
  const row = db.select().from(users).where(eq(users.username, normalized)).get();
  if (!row) return null;
  const ok = await verifyPassword(row.passwordHash, password);
  if (!ok) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    locale: row.locale,
    lastProjectId: row.lastProjectId,
  };
}

export function updateUserPreferences(
  db: Db,
  userId: string,
  patch: { displayName?: string; locale?: "de" | "en"; lastProjectId?: string | null },
): void {
  const values: Partial<typeof users.$inferInsert> = {};
  if (patch.displayName !== undefined && patch.displayName.trim()) {
    values.displayName = patch.displayName.trim();
  }
  if (patch.locale !== undefined) values.locale = patch.locale;
  if (patch.lastProjectId !== undefined) values.lastProjectId = patch.lastProjectId;
  if (Object.keys(values).length === 0) return;
  db.update(users).set(values).where(eq(users.id, userId)).run();
}

/** Resets a user's password and revokes their existing sessions. Used by CLI and settings. */
export async function resetUserPassword(db: Db, username: string, newPassword: string): Promise<void> {
  const normalized = username.trim().toLowerCase();
  const row = db.select().from(users).where(eq(users.username, normalized)).get();
  if (!row) throw new Error(`User not found: ${normalized}`);
  const passwordHash = await hashPassword(newPassword);
  db.transaction((tx) => {
    tx.update(users).set({ passwordHash }).where(eq(users.id, row.id)).run();
    tx.delete(sessions).where(eq(sessions.userId, row.id)).run();
    recordAudit(tx, {
      userId: row.id,
      entity: "user",
      entityId: row.id,
      action: "update",
      summary: `Password reset for @${normalized}`,
    });
  });
}
