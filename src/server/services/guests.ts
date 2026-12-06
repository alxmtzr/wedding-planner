import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import crypto from "node:crypto";
import { guestsToCsv, parseGuestCsv, type CsvGuest } from "@/domain/csv";
import type { Circle, Meal, Rsvp, Side } from "@/domain/types";
import { recordAudit, type Actor } from "../audit";
import type { Db } from "../db/client";
import { guestGroups, guests, households, projects } from "../db/schema";
import { listAgeGroups } from "./projects";

export function listGuestGroups(db: Db, projectId: string) {
  return db
    .select()
    .from(guestGroups)
    .where(eq(guestGroups.projectId, projectId))
    .orderBy(asc(guestGroups.sortOrder), asc(guestGroups.name))
    .all();
}

/** Ensures a non-empty guest group is registered in preconfigured `guest_groups`. */
export function ensureGuestGroup(
  tx: Pick<Db, "select" | "insert">,
  actorId: string,
  projectId: string,
  name: string,
): void {
  const trimmed = name.trim();
  if (!trimmed) return;
  const existing = tx
    .select()
    .from(guestGroups)
    .where(and(eq(guestGroups.projectId, projectId), eq(guestGroups.name, trimmed)))
    .get();
  if (existing) return;
  const all = tx
    .select({ sortOrder: guestGroups.sortOrder })
    .from(guestGroups)
    .where(eq(guestGroups.projectId, projectId))
    .all();
  const nextOrder = all.reduce((m, r) => Math.max(m, r.sortOrder), -1) + 1;
  tx.insert(guestGroups)
    .values({
      id: crypto.randomUUID(),
      projectId,
      name: trimmed,
      sortOrder: nextOrder,
      createdBy: actorId,
      updatedBy: actorId,
    })
    .run();
}

export function createGuestGroup(db: Db, actor: Actor, projectId: string, name: string): void {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Group name is required");
  db.transaction((tx) => {
    ensureGuestGroup(tx, actor.id, projectId, trimmed);
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "guest_group",
      entityId: projectId,
      action: "create",
      summary: trimmed,
    });
  });
}

export function deleteGuestGroup(db: Db, actor: Actor, groupId: string): void {
  const row = db.select().from(guestGroups).where(eq(guestGroups.id, groupId)).get();
  if (!row) throw new Error("Guest group not found");
  const now = new Date().toISOString();
  db.transaction((tx) => {
    tx.delete(guestGroups).where(eq(guestGroups.id, groupId)).run();
    tx.update(guests)
      .set({ groupName: "", updatedAt: now, updatedBy: actor.id })
      .where(and(eq(guests.projectId, row.projectId), eq(guests.groupName, row.name)))
      .run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "guest_group",
      entityId: groupId,
      action: "delete",
      summary: row.name,
    });
  });
}

export function listHouseholds(db: Db, projectId: string) {
  return db
    .select()
    .from(households)
    .where(eq(households.projectId, projectId))
    .orderBy(asc(households.name))
    .all();
}

export function listGuests(db: Db, projectId: string) {
  return db
    .select()
    .from(guests)
    .where(eq(guests.projectId, projectId))
    .orderBy(asc(guests.sortOrder), asc(guests.createdAt), asc(guests.firstName))
    .all();
}

/** Finds or creates a household by name within a project. */
export function ensureHousehold(
  tx: Pick<Db, "select" | "insert">,
  actorId: string,
  projectId: string,
  name: string,
  address = "",
): string | null {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const existing = tx
    .select()
    .from(households)
    .where(and(eq(households.projectId, projectId), eq(households.name, trimmed)))
    .get();
  if (existing) return existing.id;
  const id = crypto.randomUUID();
  tx.insert(households)
    .values({
      id,
      projectId,
      name: trimmed,
      address: address.trim(),
      createdBy: actorId,
      updatedBy: actorId,
    })
    .run();
  return id;
}

export function updateHousehold(
  db: Db,
  actor: Actor,
  householdId: string,
  patch: { name?: string; address?: string; rsvpAll?: Rsvp },
): void {
  const row = db.select().from(households).where(eq(households.id, householdId)).get();
  if (!row) throw new Error("Household not found");

  db.transaction((tx) => {
    const values: Partial<typeof households.$inferInsert> = {
      updatedAt: new Date().toISOString(),
      updatedBy: actor.id,
    };
    if (patch.name !== undefined) {
      const trimmed = patch.name.trim();
      if (!trimmed) throw new Error("Household name is required");
      values.name = trimmed;
    }
    if (patch.address !== undefined) values.address = patch.address.trim();
    tx.update(households).set(values).where(eq(households.id, householdId)).run();

    if (patch.rsvpAll) {
      tx.update(guests)
        .set({ rsvp: patch.rsvpAll, updatedAt: new Date().toISOString(), updatedBy: actor.id })
        .where(eq(guests.householdId, householdId))
        .run();
    }

    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "household",
      entityId: householdId,
      action: "update",
      summary: values.name ?? row.name,
    });
  });
}

export function deleteHousehold(db: Db, actor: Actor, householdId: string): void {
  const row = db.select().from(households).where(eq(households.id, householdId)).get();
  if (!row) throw new Error("Household not found");
  db.transaction((tx) => {
    tx.delete(households).where(eq(households.id, householdId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "household",
      entityId: householdId,
      action: "delete",
      summary: row.name,
    });
  });
}

export interface GuestInput {
  projectId: string;
  firstName: string;
  lastName?: string;
  groupName?: string;
  ageGroupId: string;
  householdName?: string;
  householdAddress?: string;
  rsvp?: Rsvp;
  meal?: Meal;
  glutenFree?: boolean;
  allergies?: string;
  side?: Side;
  circle?: Circle;
  phone?: string;
  email?: string;
  invitationSent?: boolean;
  notes?: string;
}

export function createGuest(db: Db, actor: Actor, input: GuestInput): string {
  const firstName = input.firstName.trim();
  if (!firstName) throw new Error("First name is required");
  const lastName = input.lastName?.trim() ?? "";
  const id = crypto.randomUUID();

  db.transaction((tx) => {
    const householdId = ensureHousehold(
      tx,
      actor.id,
      input.projectId,
      input.householdName ?? "",
      input.householdAddress ?? "",
    );
    const groupName = input.groupName?.trim() ?? "";
    ensureGuestGroup(tx, actor.id, input.projectId, groupName);
    const existingOrders = tx
      .select({ sortOrder: guests.sortOrder })
      .from(guests)
      .where(eq(guests.projectId, input.projectId))
      .all();
    const nextOrder = existingOrders.reduce((m, r) => Math.max(m, r.sortOrder), -1) + 1;
    // Automatically switch project headcount calculation to live guest list when adding the first guest.
    if (existingOrders.length === 0) {
      tx.update(projects)
        .set({ headcountMode: "guest_list", updatedAt: new Date().toISOString(), updatedBy: actor.id })
        .where(eq(projects.id, input.projectId))
        .run();
    }
    tx.insert(guests)
      .values({
        id,
        projectId: input.projectId,
        householdId,
        firstName,
        lastName,
        groupName,
        ageGroupId: input.ageGroupId,
        rsvp: input.rsvp ?? "pending",
        meal: input.meal ?? "unknown",
        glutenFree: input.glutenFree ?? false,
        allergies: input.allergies?.trim() ?? "",
        side: input.side ?? "both",
        circle: input.circle ?? "friends",
        phone: input.phone?.trim() ?? "",
        email: input.email?.trim() ?? "",
        invitationSent: input.invitationSent ?? false,
        notes: input.notes?.trim() ?? "",
        sortOrder: nextOrder,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();
    recordAudit(tx, {
      projectId: input.projectId,
      userId: actor.id,
      entity: "guest",
      entityId: id,
      action: "create",
      summary: `${firstName} ${lastName}`.trim(),
    });
  });

  return id;
}

export function updateGuest(
  db: Db,
  actor: Actor,
  guestId: string,
  patch: Partial<Omit<GuestInput, "projectId">>,
): void {
  const row = db.select().from(guests).where(eq(guests.id, guestId)).get();
  if (!row) throw new Error("Guest not found");

  db.transaction((tx) => {
    const values: Partial<typeof guests.$inferInsert> = {
      updatedAt: new Date().toISOString(),
      updatedBy: actor.id,
    };
    if (patch.firstName !== undefined) {
      const trimmed = patch.firstName.trim();
      if (!trimmed) throw new Error("First name is required");
      values.firstName = trimmed;
    }
    if (patch.lastName !== undefined) values.lastName = patch.lastName.trim();
    if (patch.groupName !== undefined) {
      values.groupName = patch.groupName.trim();
      ensureGuestGroup(tx, actor.id, row.projectId, values.groupName);
    }
    if (patch.ageGroupId !== undefined) values.ageGroupId = patch.ageGroupId;
    if (patch.householdName !== undefined) {
      values.householdId = ensureHousehold(
        tx,
        actor.id,
        row.projectId,
        patch.householdName,
        patch.householdAddress ?? "",
      );
    }
    if (patch.rsvp !== undefined) values.rsvp = patch.rsvp;
    if (patch.meal !== undefined) values.meal = patch.meal;
    if (patch.glutenFree !== undefined) values.glutenFree = patch.glutenFree;
    if (patch.allergies !== undefined) values.allergies = patch.allergies.trim();
    if (patch.side !== undefined) values.side = patch.side;
    if (patch.circle !== undefined) values.circle = patch.circle;
    if (patch.phone !== undefined) values.phone = patch.phone.trim();
    if (patch.email !== undefined) values.email = patch.email.trim();
    if (patch.invitationSent !== undefined) values.invitationSent = patch.invitationSent;
    if (patch.notes !== undefined) values.notes = patch.notes.trim();

    tx.update(guests).set(values).where(eq(guests.id, guestId)).run();
    const display = `${values.firstName ?? row.firstName} ${values.lastName ?? row.lastName}`.trim();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "guest",
      entityId: guestId,
      action: "update",
      summary: display,
    });
  });
}

export function deleteGuest(db: Db, actor: Actor, guestId: string): void {
  const row = db.select().from(guests).where(eq(guests.id, guestId)).get();
  if (!row) throw new Error("Guest not found");
  db.transaction((tx) => {
    tx.delete(guests).where(eq(guests.id, guestId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "guest",
      entityId: guestId,
      action: "delete",
      summary: `${row.firstName} ${row.lastName}`.trim(),
    });
  });
}

export function exportProjectGuestsCsv(db: Db, projectId: string): string {
  const groups = listAgeGroups(db, projectId);
  const hhMap = new Map(listHouseholds(db, projectId).map((h) => [h.id, h.name]));
  const rows: CsvGuest[] = listGuests(db, projectId).map((g) => ({
    firstName: g.firstName,
    lastName: g.lastName,
    groupName: g.groupName,
    household: g.householdId ? (hhMap.get(g.householdId) ?? "") : "",
    ageGroupId: g.ageGroupId,
    rsvp: g.rsvp,
    meal: g.meal,
    glutenFree: g.glutenFree,
    allergies: g.allergies,
    side: g.side,
    circle: g.circle,
    phone: g.phone,
    email: g.email,
    invitationSent: g.invitationSent,
    notes: g.notes,
  }));
  return guestsToCsv(rows, groups);
}

export function importProjectGuestsCsv(
  db: Db,
  actor: Actor,
  projectId: string,
  csvText: string,
): { imported: number; errors: { line: number; error: string }[] } {
  const groups = listAgeGroups(db, projectId);
  const parsed = parseGuestCsv(csvText, groups);
  if (parsed.guests.length === 0) {
    return { imported: 0, errors: parsed.errors };
  }

  db.transaction((tx) => {
    const existingOrders = tx
      .select({ sortOrder: guests.sortOrder })
      .from(guests)
      .where(eq(guests.projectId, projectId))
      .all();
    if (existingOrders.length === 0) {
      tx.update(projects)
        .set({ headcountMode: "guest_list", updatedAt: new Date().toISOString(), updatedBy: actor.id })
        .where(eq(projects.id, projectId))
        .run();
    }
    let nextOrder = existingOrders.reduce((m, r) => Math.max(m, r.sortOrder), -1) + 1;
    for (const g of parsed.guests) {
      const householdId = ensureHousehold(tx, actor.id, projectId, g.household);
      const groupName = g.groupName?.trim() ?? "";
      ensureGuestGroup(tx, actor.id, projectId, groupName);
      tx.insert(guests)
        .values({
          id: crypto.randomUUID(),
          projectId,
          householdId,
          firstName: g.firstName,
          lastName: g.lastName,
          groupName,
          ageGroupId: g.ageGroupId,
          rsvp: g.rsvp,
          meal: g.meal,
          glutenFree: g.glutenFree,
          allergies: g.allergies,
          side: g.side,
          circle: g.circle,
          phone: g.phone,
          email: g.email,
          invitationSent: g.invitationSent,
          notes: g.notes,
          sortOrder: nextOrder++,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    }
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "guest",
      entityId: projectId,
      action: "create",
      summary: `CSV import (${parsed.guests.length} guests)`,
    });
  });

  return { imported: parsed.guests.length, errors: parsed.errors };
}

/** Assigns multiple selected guests in a project to a custom group (or clears it when empty). */
export function assignGuestsGroup(
  db: Db,
  actor: Actor,
  projectId: string,
  guestIds: readonly string[],
  groupName: string,
): void {
  if (guestIds.length === 0) return;
  const trimmed = groupName.trim();
  const now = new Date().toISOString();
  db.transaction((tx) => {
    ensureGuestGroup(tx, actor.id, projectId, trimmed);
    tx.update(guests)
      .set({ groupName: trimmed, updatedAt: now, updatedBy: actor.id })
      .where(and(eq(guests.projectId, projectId), inArray(guests.id, [...guestIds])))
      .run();
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "guest",
      entityId: projectId,
      action: "update",
      summary: `${guestIds.length} guests → ${trimmed || "ungrouped"}`,
    });
  });
}

/** Renames (or clears) an existing guest group across all matching guests in a project. */
export function renameGuestGroup(
  db: Db,
  actor: Actor,
  projectId: string,
  oldGroupName: string,
  newGroupName: string,
): void {
  const from = oldGroupName.trim();
  if (!from) return;
  const to = newGroupName.trim();
  if (from === to) return;
  const now = new Date().toISOString();
  db.transaction((tx) => {
    if (!to) {
      tx.delete(guestGroups)
        .where(and(eq(guestGroups.projectId, projectId), eq(guestGroups.name, from)))
        .run();
    } else {
      const targetExists = tx
        .select()
        .from(guestGroups)
        .where(and(eq(guestGroups.projectId, projectId), eq(guestGroups.name, to)))
        .get();
      if (targetExists) {
        tx.delete(guestGroups)
          .where(and(eq(guestGroups.projectId, projectId), eq(guestGroups.name, from)))
          .run();
      } else {
        const srcGroup = tx
          .select()
          .from(guestGroups)
          .where(and(eq(guestGroups.projectId, projectId), eq(guestGroups.name, from)))
          .get();
        if (srcGroup) {
          tx.update(guestGroups)
            .set({ name: to, updatedAt: now, updatedBy: actor.id })
            .where(eq(guestGroups.id, srcGroup.id))
            .run();
        } else {
          ensureGuestGroup(tx, actor.id, projectId, to);
        }
      }
    }
    tx.update(guests)
      .set({ groupName: to, updatedAt: now, updatedBy: actor.id })
      .where(and(eq(guests.projectId, projectId), eq(guests.groupName, from)))
      .run();
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "guest",
      entityId: projectId,
      action: "update",
      summary: `Group "${from}" → "${to || "ungrouped"}"`,
    });
  });
}

/**
 * Reorders guests in a project and optionally updates their `groupName` in one transaction
 * (used for both intra-group drag-and-drop sorting and cross-group drag-and-drop moves).
 */
export function reorderGuests(
  db: Db,
  actor: Actor,
  projectId: string,
  ordered: readonly { id: string; groupName?: string }[],
): void {
  if (ordered.length === 0) return;
  const now = new Date().toISOString();
  db.transaction((tx) => {
    const ensuredGroups = new Set<string>();
    ordered.forEach((entry, idx) => {
      const values: Partial<typeof guests.$inferInsert> = {
        sortOrder: idx,
        updatedAt: now,
        updatedBy: actor.id,
      };
      if (entry.groupName !== undefined) {
        const trimmed = entry.groupName.trim();
        values.groupName = trimmed;
        if (trimmed && !ensuredGroups.has(trimmed)) {
          ensuredGroups.add(trimmed);
          ensureGuestGroup(tx, actor.id, projectId, trimmed);
        }
      }
      tx.update(guests)
        .set(values)
        .where(and(eq(guests.projectId, projectId), eq(guests.id, entry.id)))
        .run();
    });
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "guest",
      entityId: projectId,
      action: "update",
      summary: `Reordered ${ordered.length} guests`,
    });
  });
}
