import { desc, eq, or, isNull } from "drizzle-orm";
import type { Db } from "./db/client";
import { auditLog, users } from "./db/schema";

export interface Actor {
  id: string;
  username: string;
  displayName: string;
  locale: "de" | "en";
}

export interface AuditInput {
  projectId?: string | null;
  userId?: string | null;
  entity: string;
  entityId: string;
  action: "create" | "update" | "delete";
  summary: string;
  diff?: Record<string, unknown> | null;
}

/** Inserts an audit log entry using the given database or transaction handle. */
export function recordAudit(tx: Pick<Db, "insert">, input: AuditInput): void {
  tx.insert(auditLog)
    .values({
      projectId: input.projectId ?? null,
      userId: input.userId ?? null,
      entity: input.entity,
      entityId: input.entityId,
      action: input.action,
      summary: input.summary,
      diff: input.diff ?? null,
    })
    .run();
}

export interface AuditFeedItem {
  id: number;
  projectId: string | null;
  entity: string;
  entityId: string;
  action: "create" | "update" | "delete";
  summary: string;
  createdAt: string;
  actorName: string | null;
}

/** Lists recent audit entries for a project (plus global entries if requested). */
export function listAuditFeed(db: Db, projectId: string, limit = 20): AuditFeedItem[] {
  const rows = db
    .select({
      id: auditLog.id,
      projectId: auditLog.projectId,
      entity: auditLog.entity,
      entityId: auditLog.entityId,
      action: auditLog.action,
      summary: auditLog.summary,
      createdAt: auditLog.createdAt,
      actorName: users.displayName,
    })
    .from(auditLog)
    .leftJoin(users, eq(auditLog.userId, users.id))
    .where(or(eq(auditLog.projectId, projectId), isNull(auditLog.projectId)))
    .orderBy(desc(auditLog.id))
    .limit(limit)
    .all();
  return rows;
}
