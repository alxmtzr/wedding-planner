import "server-only";
import { asc, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { recordAudit, type Actor } from "../audit";
import type { Db } from "../db/client";
import { contributions } from "../db/schema";

export function listContributions(db: Db, projectId: string) {
  return db
    .select()
    .from(contributions)
    .where(eq(contributions.projectId, projectId))
    .orderBy(asc(contributions.createdAt))
    .all();
}

export interface CreateContributionInput {
  projectId: string;
  label: string;
  amountCents: number;
  receivedAt?: string | null;
  notes?: string;
}

export function createContribution(
  db: Db,
  actor: Actor,
  input: CreateContributionInput,
): string {
  const label = input.label.trim();
  if (!label) throw new Error("Contribution label is required");
  const amountCents = Math.max(0, Math.round(input.amountCents));
  const id = crypto.randomUUID();

  db.transaction((tx) => {
    tx.insert(contributions)
      .values({
        id,
        projectId: input.projectId,
        label,
        amountCents,
        receivedAt: input.receivedAt || null,
        notes: input.notes?.trim() ?? "",
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();
    recordAudit(tx, {
      projectId: input.projectId,
      userId: actor.id,
      entity: "contribution",
      entityId: id,
      action: "create",
      summary: label,
    });
  });

  return id;
}

export function updateContribution(
  db: Db,
  actor: Actor,
  contributionId: string,
  patch: {
    label?: string;
    amountCents?: number;
    receivedAt?: string | null;
    notes?: string;
  },
): void {
  const row = db
    .select()
    .from(contributions)
    .where(eq(contributions.id, contributionId))
    .get();
  if (!row) throw new Error("Contribution not found");

  const values: Partial<typeof contributions.$inferInsert> = {
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };
  if (patch.label !== undefined) {
    const trimmed = patch.label.trim();
    if (!trimmed) throw new Error("Contribution label is required");
    values.label = trimmed;
  }
  if (patch.amountCents !== undefined) {
    values.amountCents = Math.max(0, Math.round(patch.amountCents));
  }
  if (patch.receivedAt !== undefined) {
    values.receivedAt = patch.receivedAt || null;
  }
  if (patch.notes !== undefined) {
    values.notes = patch.notes.trim();
  }

  db.transaction((tx) => {
    tx.update(contributions)
      .set(values)
      .where(eq(contributions.id, contributionId))
      .run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "contribution",
      entityId: contributionId,
      action: "update",
      summary: values.label ?? row.label,
    });
  });
}

export function deleteContribution(
  db: Db,
  actor: Actor,
  contributionId: string,
): void {
  const row = db
    .select()
    .from(contributions)
    .where(eq(contributions.id, contributionId))
    .get();
  if (!row) throw new Error("Contribution not found");

  db.transaction((tx) => {
    tx.delete(contributions).where(eq(contributions.id, contributionId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "contribution",
      entityId: contributionId,
      action: "delete",
      summary: row.label,
    });
  });
}
