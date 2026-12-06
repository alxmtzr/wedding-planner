import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import crypto from "node:crypto";
import type { HeadcountMode } from "@/domain/types";
import { recordAudit, type Actor } from "../audit";
import type { Db } from "../db/client";
import {
  ageGroups,
  categories,
  costItems,
  guestGroups,
  guests,
  offers,
  projects,
  tasks,
} from "../db/schema";
import { DEFAULT_AGE_GROUPS, DEFAULT_CATEGORIES, TASK_TEMPLATE, type Locale } from "../seeds";

export interface CreateProjectInput {
  name: string;
  partner1?: string;
  partner2?: string;
  weddingDate?: string | null;
  venueCity?: string;
  totalBudgetCents?: number | null;
  seedTasks?: boolean;
  locale?: Locale;
}

export function listProjects(db: Db, includeArchived = false) {
  const all = db.select().from(projects).orderBy(desc(projects.createdAt)).all();
  return includeArchived ? all : all.filter((p) => !p.archivedAt);
}

export function getProject(db: Db, projectId: string) {
  return db.select().from(projects).where(eq(projects.id, projectId)).get() ?? null;
}

export function listAgeGroups(db: Db, projectId: string) {
  return db
    .select()
    .from(ageGroups)
    .where(eq(ageGroups.projectId, projectId))
    .orderBy(asc(ageGroups.sortOrder), asc(ageGroups.createdAt))
    .all();
}

export function listCategories(db: Db, projectId: string) {
  return db
    .select()
    .from(categories)
    .where(eq(categories.projectId, projectId))
    .orderBy(asc(categories.sortOrder), asc(categories.createdAt))
    .all();
}

/** Creates a project along with default age groups, categories and optional task template. */
export function createProject(db: Db, actor: Actor, input: CreateProjectInput): string {
  const name = input.name.trim();
  if (!name) throw new Error("Project name is required");
  const locale: Locale = input.locale ?? actor.locale ?? "de";
  const projectId = crypto.randomUUID();
  const now = new Date().toISOString();

  db.transaction((tx) => {
    tx.insert(projects)
      .values({
        id: projectId,
        name,
        partner1: input.partner1?.trim() ?? "",
        partner2: input.partner2?.trim() ?? "",
        weddingDate: input.weddingDate || null,
        venueCity: input.venueCity?.trim() ?? "",
        totalBudgetCents: input.totalBudgetCents ?? null,
        headcountMode: "guest_list",
        createdAt: now,
        updatedAt: now,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();

    DEFAULT_AGE_GROUPS.forEach((ag, index) => {
      tx.insert(ageGroups)
        .values({
          id: crypto.randomUUID(),
          projectId,
          name: ag.name[locale],
          sortOrder: index,
          plannedCount: ag.plannedCount,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    });

    DEFAULT_CATEGORIES.forEach((cat, index) => {
      tx.insert(categories)
        .values({
          id: crypto.randomUUID(),
          projectId,
          name: cat.name[locale],
          icon: cat.icon,
          sortOrder: index,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    });

    const p1 = input.partner1?.trim() ?? "";
    const p2 = input.partner2?.trim() ?? "";
    const defaultGroups =
      locale === "en"
        ? p1 && p2
          ? [`${p1}'s Family`, `${p2}'s Family`, `${p1}'s Friends`, `${p2}'s Friends`, "Colleagues"]
          : ["Bride's Family", "Groom's Family", "Friends", "Colleagues"]
        : p1 && p2
          ? [`Familie ${p1}`, `Familie ${p2}`, `Freunde ${p1}`, `Freunde ${p2}`, "Arbeitskollegen"]
          : ["Familie Braut", "Familie Bräutigam", "Freunde", "Arbeitskollegen"];

    defaultGroups.forEach((gName, index) => {
      tx.insert(guestGroups)
        .values({
          id: crypto.randomUUID(),
          projectId,
          name: gName,
          sortOrder: index,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    });

    if (input.seedTasks !== false) {
      TASK_TEMPLATE.forEach((tpl, index) => {
        tx.insert(tasks)
          .values({
            id: crypto.randomUUID(),
            projectId,
            title: tpl.title[locale],
            relativeOffsetDays: tpl.offsetDays,
            sortOrder: index,
            createdBy: actor.id,
            updatedBy: actor.id,
          })
          .run();
      });
    }

    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "project",
      entityId: projectId,
      action: "create",
      summary: name,
    });
  });

  return projectId;
}

export interface UpdateProjectInput {
  name?: string;
  partner1?: string;
  partner2?: string;
  weddingDate?: string | null;
  venueCity?: string;
  totalBudgetCents?: number | null;
  headcountMode?: HeadcountMode;
}

export function updateProject(
  db: Db,
  actor: Actor,
  projectId: string,
  input: UpdateProjectInput,
): void {
  const existing = getProject(db, projectId);
  if (!existing) throw new Error("Project not found");

  const values: Partial<typeof projects.$inferInsert> = {
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) throw new Error("Project name is required");
    values.name = trimmed;
  }
  if (input.partner1 !== undefined) values.partner1 = input.partner1.trim();
  if (input.partner2 !== undefined) values.partner2 = input.partner2.trim();
  if (input.weddingDate !== undefined) values.weddingDate = input.weddingDate || null;
  if (input.venueCity !== undefined) values.venueCity = input.venueCity.trim();
  if (input.totalBudgetCents !== undefined) values.totalBudgetCents = input.totalBudgetCents;
  if (input.headcountMode !== undefined) values.headcountMode = input.headcountMode;

  db.transaction((tx) => {
    tx.update(projects).set(values).where(eq(projects.id, projectId)).run();
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "project",
      entityId: projectId,
      action: "update",
      summary: values.name ?? existing.name,
    });
  });
}

export function setProjectArchived(
  db: Db,
  actor: Actor,
  projectId: string,
  archived: boolean,
): void {
  const existing = getProject(db, projectId);
  if (!existing) throw new Error("Project not found");
  const now = new Date().toISOString();
  db.transaction((tx) => {
    tx.update(projects)
      .set({ archivedAt: archived ? now : null, updatedAt: now, updatedBy: actor.id })
      .where(eq(projects.id, projectId))
      .run();
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "project",
      entityId: projectId,
      action: "update",
      summary: `${existing.name} (${archived ? "archived" : "restored"})`,
    });
  });
}

export function deleteProject(db: Db, actor: Actor, projectId: string): void {
  const existing = getProject(db, projectId);
  if (!existing) throw new Error("Project not found");
  db.transaction((tx) => {
    tx.delete(projects).where(eq(projects.id, projectId)).run();
    recordAudit(tx, {
      userId: actor.id,
      entity: "project",
      entityId: projectId,
      action: "delete",
      summary: existing.name,
    });
  });
}

/**
 * Duplicates a project as a template: copies settings, age groups, categories/budgets,
 * tasks (reset to undone), and optionally offers & cost items. Guests and payments are never copied.
 */
export function duplicateProject(
  db: Db,
  actor: Actor,
  sourceProjectId: string,
  options: { name: string; includeOffers?: boolean },
): string {
  const source = getProject(db, sourceProjectId);
  if (!source) throw new Error("Source project not found");
  const newName = options.name.trim();
  if (!newName) throw new Error("Project name is required");

  const newProjectId = crypto.randomUUID();
  const now = new Date().toISOString();

  db.transaction((tx) => {
    tx.insert(projects)
      .values({
        id: newProjectId,
        name: newName,
        partner1: source.partner1,
        partner2: source.partner2,
        weddingDate: source.weddingDate,
        venueCity: source.venueCity,
        totalBudgetCents: source.totalBudgetCents,
        headcountMode: source.headcountMode === "confirmed_only" ? "confirmed_only" : "guest_list",
        createdAt: now,
        updatedAt: now,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();

    const groupMap = new Map<string, string>();
    for (const ag of listAgeGroups(db, sourceProjectId)) {
      const newId = crypto.randomUUID();
      groupMap.set(ag.id, newId);
      tx.insert(ageGroups)
        .values({
          id: newId,
          projectId: newProjectId,
          name: ag.name,
          sortOrder: ag.sortOrder,
          plannedCount: ag.plannedCount,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    }

    const catMap = new Map<string, string>();
    for (const cat of listCategories(db, sourceProjectId)) {
      const newId = crypto.randomUUID();
      catMap.set(cat.id, newId);
      tx.insert(categories)
        .values({
          id: newId,
          projectId: newProjectId,
          name: cat.name,
          icon: cat.icon,
          sortOrder: cat.sortOrder,
          budgetCents: cat.budgetCents,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    }

    const srcGuestGroups = tx
      .select()
      .from(guestGroups)
      .where(eq(guestGroups.projectId, sourceProjectId))
      .all();
    for (const gg of srcGuestGroups) {
      tx.insert(guestGroups)
        .values({
          id: crypto.randomUUID(),
          projectId: newProjectId,
          name: gg.name,
          sortOrder: gg.sortOrder,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    }

    const srcTasks = tx
      .select()
      .from(tasks)
      .where(eq(tasks.projectId, sourceProjectId))
      .all();
    for (const t of srcTasks) {
      tx.insert(tasks)
        .values({
          id: crypto.randomUUID(),
          projectId: newProjectId,
          title: t.title,
          notes: t.notes,
          dueDate: null,
          relativeOffsetDays: t.relativeOffsetDays,
          assigneeId: null,
          doneAt: null,
          sortOrder: t.sortOrder,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    }

    if (options.includeOffers) {
      const srcOffers = tx
        .select()
        .from(offers)
        .where(eq(offers.projectId, sourceProjectId))
        .all();
      const srcOfferIds = srcOffers.map((o) => o.id);
      const srcItems =
        srcOfferIds.length > 0
          ? tx.select().from(costItems).where(inArray(costItems.offerId, srcOfferIds)).all()
          : [];

      const offerMap = new Map<string, string>();
      for (const o of srcOffers) {
        offerMap.set(o.id, crypto.randomUUID());
      }

      for (const o of srcOffers) {
        const newOfferId = offerMap.get(o.id)!;
        const mappedOverride = o.headcountOverride
          ? Object.fromEntries(
              Object.entries(o.headcountOverride)
                .map(([gid, cnt]) => [groupMap.get(gid), cnt] as const)
                .filter((pair): pair is [string, number] => Boolean(pair[0])),
            )
          : null;
        tx.insert(offers)
          .values({
            id: newOfferId,
            projectId: newProjectId,
            categoryId: catMap.get(o.categoryId)!,
            vendorName: o.vendorName,
            status: "quoted",
            isSelected: o.isSelected,
            rating: o.rating,
            pros: o.pros,
            cons: o.cons,
            capacity: o.capacity,
            headcountOverride: mappedOverride,
            contact: o.contact,
            notes: o.notes,
            venueOfferIds: o.venueOfferIds
              .map((vid) => offerMap.get(vid))
              .filter((vid): vid is string => Boolean(vid)),
            createdBy: actor.id,
            updatedBy: actor.id,
          })
          .run();

        for (const item of srcItems.filter((i) => i.offerId === o.id)) {
          const mappedGroupPrices = item.groupPrices
            ? Object.fromEntries(
                Object.entries(item.groupPrices)
                  .map(([gid, cents]) => [groupMap.get(gid), cents] as const)
                  .filter((pair): pair is [string, number] => Boolean(pair[0])),
              )
            : null;
          tx.insert(costItems)
            .values({
              id: crypto.randomUUID(),
              offerId: newOfferId,
              categoryId: catMap.get(item.categoryId)!,
              label: item.label,
              type: item.type,
              amountCents: item.amountCents,
              quantity: item.quantity,
              percent: item.percent,
              percentBaseCategoryIds: item.percentBaseCategoryIds
                .map((cid) => catMap.get(cid))
                .filter((cid): cid is string => Boolean(cid)),
              groupPrices: mappedGroupPrices,
              isOptional: item.isOptional,
              isEnabled: item.isEnabled,
              isExternal: item.isExternal,
              vendorOrigin: item.vendorOrigin,
              sortOrder: item.sortOrder,
              createdBy: actor.id,
              updatedBy: actor.id,
            })
            .run();
        }
      }
    }

    recordAudit(tx, {
      projectId: newProjectId,
      userId: actor.id,
      entity: "project",
      entityId: newProjectId,
      action: "create",
      summary: `${newName} (duplicated from ${source.name})`,
    });
  });

  return newProjectId;
}

/** Age group management (default: Baby, Kind, Erwachsener, extendable). */
export function createAgeGroup(
  db: Db,
  actor: Actor,
  projectId: string,
  input: { name: string; plannedCount?: number },
): string {
  const name = input.name.trim();
  if (!name) throw new Error("Age group name is required");
  const existing = listAgeGroups(db, projectId);
  const id = crypto.randomUUID();
  db.transaction((tx) => {
    tx.insert(ageGroups)
      .values({
        id,
        projectId,
        name,
        sortOrder: existing.length,
        plannedCount: Math.max(0, input.plannedCount ?? 0),
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "age_group",
      entityId: id,
      action: "create",
      summary: name,
    });
  });
  return id;
}

export function updateAgeGroup(
  db: Db,
  actor: Actor,
  groupId: string,
  patch: { name?: string; plannedCount?: number; sortOrder?: number },
): void {
  const row = db.select().from(ageGroups).where(eq(ageGroups.id, groupId)).get();
  if (!row) throw new Error("Age group not found");
  const values: Partial<typeof ageGroups.$inferInsert> = {
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };
  if (patch.name !== undefined) {
    const trimmed = patch.name.trim();
    if (!trimmed) throw new Error("Age group name is required");
    values.name = trimmed;
  }
  if (patch.plannedCount !== undefined) values.plannedCount = Math.max(0, Math.round(patch.plannedCount));
  if (patch.sortOrder !== undefined) values.sortOrder = patch.sortOrder;

  db.transaction((tx) => {
    tx.update(ageGroups).set(values).where(eq(ageGroups.id, groupId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "age_group",
      entityId: groupId,
      action: "update",
      summary: values.name ?? row.name,
    });
  });
}

export function deleteAgeGroup(db: Db, actor: Actor, groupId: string): void {
  const row = db.select().from(ageGroups).where(eq(ageGroups.id, groupId)).get();
  if (!row) throw new Error("Age group not found");
  const assignedGuests = db.select().from(guests).where(eq(guests.ageGroupId, groupId)).all();
  if (assignedGuests.length > 0) {
    throw new Error("Cannot delete age group while guests are assigned to it");
  }
  const allGroups = listAgeGroups(db, row.projectId);
  if (allGroups.length <= 1) {
    throw new Error("At least one age group must remain");
  }
  db.transaction((tx) => {
    tx.delete(ageGroups).where(eq(ageGroups.id, groupId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "age_group",
      entityId: groupId,
      action: "delete",
      summary: row.name,
    });
  });
}

/** Category management (each category can hold offers and an optional budget). */
export function createCategory(
  db: Db,
  actor: Actor,
  projectId: string,
  input: { name: string; icon?: string; budgetCents?: number | null },
): string {
  const name = input.name.trim();
  if (!name) throw new Error("Category name is required");
  const existing = listCategories(db, projectId);
  const id = crypto.randomUUID();
  db.transaction((tx) => {
    tx.insert(categories)
      .values({
        id,
        projectId,
        name,
        icon: input.icon ?? "tag",
        sortOrder: existing.length,
        budgetCents: input.budgetCents ?? null,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();
    recordAudit(tx, {
      projectId,
      userId: actor.id,
      entity: "category",
      entityId: id,
      action: "create",
      summary: name,
    });
  });
  return id;
}

export function updateCategory(
  db: Db,
  actor: Actor,
  categoryId: string,
  patch: { name?: string; icon?: string; budgetCents?: number | null; sortOrder?: number },
): void {
  const row = db.select().from(categories).where(eq(categories.id, categoryId)).get();
  if (!row) throw new Error("Category not found");
  const values: Partial<typeof categories.$inferInsert> = {
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };
  if (patch.name !== undefined) {
    const trimmed = patch.name.trim();
    if (!trimmed) throw new Error("Category name is required");
    values.name = trimmed;
  }
  if (patch.icon !== undefined) values.icon = patch.icon;
  if (patch.budgetCents !== undefined) values.budgetCents = patch.budgetCents;
  if (patch.sortOrder !== undefined) values.sortOrder = patch.sortOrder;

  db.transaction((tx) => {
    tx.update(categories).set(values).where(eq(categories.id, categoryId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "category",
      entityId: categoryId,
      action: "update",
      summary: values.name ?? row.name,
    });
  });
}

export function deleteCategory(db: Db, actor: Actor, categoryId: string): void {
  const row = db.select().from(categories).where(eq(categories.id, categoryId)).get();
  if (!row) throw new Error("Category not found");
  db.transaction((tx) => {
    tx.delete(categories).where(eq(categories.id, categoryId)).run();
    recordAudit(tx, {
      projectId: row.projectId,
      userId: actor.id,
      entity: "category",
      entityId: categoryId,
      action: "delete",
      summary: row.name,
    });
  });
}

/** Updates sort_order of categories within a project. */
export function reorderCategories(
  db: Db,
  actor: Actor,
  projectId: string,
  orderedCategoryIds: readonly string[],
): void {
  if (orderedCategoryIds.length === 0) return;
  const now = new Date().toISOString();
  db.transaction((tx) => {
    orderedCategoryIds.forEach((id, idx) => {
      tx.update(categories)
        .set({ sortOrder: idx, updatedAt: now, updatedBy: actor.id })
        .where(and(eq(categories.projectId, projectId), eq(categories.id, id)))
        .run();
    });
  });
}
