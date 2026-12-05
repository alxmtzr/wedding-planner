import "server-only";
import { and, asc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { recordAudit, type Actor } from "../audit";
import type { Db } from "../db/client";
import { tasks } from "../db/schema";
import { TASK_TEMPLATE, type Locale } from "../seeds";

export function listTasks(db: Db, projectId: string) {
  return db
    .select()
    .from(tasks)
    .where(eq(tasks.projectId, projectId))
    .orderBy(asc(tasks.sortOrder), asc(tasks.createdAt))
    .all();
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  notes?: string;
  dueDate?: string | null;
  relativeOffsetDays?: number | null;
  assigneeId?: string | null;
}

export function createTask(db: Db, actor: Actor, input: CreateTaskInput): string {
  const title = input.title.trim();
  if (!title) throw new Error("Task title is required");
  const existing = listTasks(db, input.projectId);
  const id = crypto.randomUUID();

  db.transaction((tx) => {
    tx.insert(tasks)
      .values({
        id,
        projectId: input.projectId,
        title,
        notes: input.notes?.trim() ?? "",
        dueDate: input.dueDate || null,
        relativeOffsetDays: input.relativeOffsetDays ?? null,
        assigneeId: input.assigneeId || null,
        sortOrder: existing.length,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();
    recordAudit(tx, {
      projectId: input.projectId,
      userId: actor.id,
      entity: "task",
      entityId: id,
      action: "create",
      summary: title,
    });
  });

  return id;
}

export function updateTask(
  db: Db,
  actor: Actor,
  taskId: string,
  patch: {
    title?: string;
    notes?: string;
    dueDate?: string | null;
    relativeOffsetDays?: number | null;
    assigneeId?: string | null;
    done?: boolean;
  },
): void {
  const row = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!row) throw new Error("Task not found");

  const values: Partial<typeof tasks.$inferInsert> = {
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };
  if (patch.title !== undefined) {
    const trimmed = patch.title.trim();
    if (!trimmed) throw new Error("Task title is required");
    values.title = trimmed;
  }
  if (patch.notes !== undefined) values.notes = patch.notes.trim();
  if (patch.dueDate !== undefined) values.dueDate = patch.dueDate || null;
  if (patch.relativeOffsetDays !== undefined) values.relativeOffsetDays = patch.relativeOffsetDays;
  if (patch.assigneeId !== undefined) values.assigneeId = patch.assigneeId || null;
  if (patch.done !== undefined) {
    values.doneAt = patch.done ? new Date().toISOString() : null;
  }

  db.transaction((tx) => {
    tx.update(tasks).set(values).where(eq(tasks.id, taskId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "task",
      entityId: taskId,
      action: "update",
      summary: values.title ?? row.title,
    });
  });
}

export function deleteTask(db: Db, actor: Actor, taskId: string): void {
  const row = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!row) throw new Error("Task not found");
  db.transaction((tx) => {
    tx.delete(tasks).where(eq(tasks.id, taskId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "task",
      entityId: taskId,
      action: "delete",
      summary: row.title,
    });
  });
}

/** Appends missing template tasks to a project (skips titles already present). */
export function applyTaskTemplate(db: Db, actor: Actor, projectId: string, locale?: Locale): number {
  const lang: Locale = locale ?? actor.locale ?? "de";
  const existing = listTasks(db, projectId);
  const existingTitles = new Set(existing.map((t) => t.title.trim().toLowerCase()));
  let added = 0;

  db.transaction((tx) => {
    TASK_TEMPLATE.forEach((tpl, index) => {
      const title = tpl.title[lang];
      if (existingTitles.has(title.toLowerCase())) return;
      tx.insert(tasks)
        .values({
          id: crypto.randomUUID(),
          projectId,
          title,
          relativeOffsetDays: tpl.offsetDays,
          sortOrder: existing.length + index,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
      added += 1;
    });
    if (added > 0) {
      recordAudit(tx, {
        projectId,
        userId: actor.id,
        entity: "task",
        entityId: projectId,
        action: "create",
        summary: `Template applied (${added} tasks)`,
      });
    }
  });

  return added;
}

/** Updates sort_order of tasks according to the supplied ordered ID list. */
export function reorderTasks(
  db: Db,
  actor: Actor,
  projectId: string,
  orderedTaskIds: readonly string[],
): void {
  if (orderedTaskIds.length === 0) return;
  const now = new Date().toISOString();
  db.transaction((tx) => {
    orderedTaskIds.forEach((id, idx) => {
      tx.update(tasks)
        .set({ sortOrder: idx, updatedAt: now, updatedBy: actor.id })
        .where(and(eq(tasks.projectId, projectId), eq(tasks.id, id)))
        .run();
    });
  });
}
