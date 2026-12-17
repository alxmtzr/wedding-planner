import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import crypto from "node:crypto";
import type { CostItemType, OfferStatus, Payer } from "@/domain/types";
import { recordAudit, type Actor } from "../audit";
import type { Db } from "../db/client";
import { categories, costItems, offers, payments, type Contact } from "../db/schema";

export interface CreateOfferInput {
  projectId: string;
  categoryId: string;
  vendorName: string;
  status?: OfferStatus;
  isSelected?: boolean;
  rating?: number | null;
  pros?: string[];
  cons?: string[];
  capacity?: number | null;
  headcountOverride?: Record<string, number> | null;
  venueOfferIds?: string[];
  contact?: Partial<Contact>;
  notes?: string;
}

const EMPTY_CONTACT: Contact = { name: "", phone: "", email: "", website: "" };

export function getOffer(db: Db, offerId: string) {
  return db.select().from(offers).where(eq(offers.id, offerId)).get() ?? null;
}

export function listOffersForProject(db: Db, projectId: string) {
  return db
    .select()
    .from(offers)
    .where(eq(offers.projectId, projectId))
    .orderBy(asc(offers.createdAt))
    .all();
}

export function listOffersForCategory(db: Db, categoryId: string) {
  return db
    .select()
    .from(offers)
    .where(eq(offers.categoryId, categoryId))
    .orderBy(asc(offers.createdAt))
    .all();
}

export function listCostItemsForOffers(db: Db, offerIds: readonly string[]) {
  if (offerIds.length === 0) return [];
  return db
    .select()
    .from(costItems)
    .where(inArray(costItems.offerId, [...offerIds]))
    .orderBy(asc(costItems.sortOrder), asc(costItems.createdAt))
    .all();
}

export function listPaymentsForOffers(db: Db, offerIds: readonly string[]) {
  if (offerIds.length === 0) return [];
  return db
    .select()
    .from(payments)
    .where(inArray(payments.offerId, [...offerIds]))
    .orderBy(asc(payments.dueDate), asc(payments.createdAt))
    .all();
}

export function createOffer(db: Db, actor: Actor, input: CreateOfferInput): string {
  const vendorName = input.vendorName.trim();
  if (!vendorName) throw new Error("Vendor name is required");
  const cat = db.select().from(categories).where(eq(categories.id, input.categoryId)).get();
  if (!cat || cat.projectId !== input.projectId) throw new Error("Category not found");

  const id = crypto.randomUUID();
  const status = input.status ?? "quoted";
  const venueOfferIds = [...new Set((input.venueOfferIds ?? []).map((v) => v.trim()).filter(Boolean))];
  const isSelected =
    input.isSelected ?? (status === "booked" || (venueOfferIds.length > 0 && status !== "rejected"));
  const contact: Contact = { ...EMPTY_CONTACT, ...input.contact };

  db.transaction((tx) => {
    if (isSelected && venueOfferIds.length === 0) {
      // Unselect previously selected general/venue offers in this category unless booked or venue-scoped.
      const siblings = tx
        .select()
        .from(offers)
        .where(and(eq(offers.categoryId, input.categoryId), eq(offers.isSelected, true)))
        .all();
      for (const sib of siblings) {
        if (sib.status !== "booked" && sib.venueOfferIds.length === 0) {
          tx.update(offers).set({ isSelected: false }).where(eq(offers.id, sib.id)).run();
        }
      }
    }
    tx.insert(offers)
      .values({
        id,
        projectId: input.projectId,
        categoryId: input.categoryId,
        vendorName,
        status,
        isSelected,
        rating: input.rating ?? null,
        pros: (input.pros ?? []).map((s) => s.trim()).filter(Boolean),
        cons: (input.cons ?? []).map((s) => s.trim()).filter(Boolean),
        capacity: input.capacity ?? null,
        headcountOverride: input.headcountOverride ?? null,
        contact,
        notes: input.notes?.trim() ?? "",
        venueOfferIds,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();
    recordAudit(tx, {
      projectId: input.projectId,
      userId: actor.id,
      entity: "offer",
      entityId: id,
      action: "create",
      summary: `${vendorName} (${cat.name})`,
    });
  });

  return id;
}

export interface UpdateOfferInput {
  vendorName?: string;
  status?: OfferStatus;
  isSelected?: boolean;
  rating?: number | null;
  pros?: string[];
  cons?: string[];
  capacity?: number | null;
  headcountOverride?: Record<string, number> | null;
  venueOfferIds?: string[];
  contact?: Partial<Contact>;
  notes?: string;
}

export function updateOffer(
  db: Db,
  actor: Actor,
  offerId: string,
  patch: UpdateOfferInput,
): void {
  const existing = getOffer(db, offerId);
  if (!existing) throw new Error("Offer not found");

  const values: Partial<typeof offers.$inferInsert> = {
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };
  if (patch.vendorName !== undefined) {
    const trimmed = patch.vendorName.trim();
    if (!trimmed) throw new Error("Vendor name is required");
    values.vendorName = trimmed;
  }
  if (patch.status !== undefined) {
    values.status = patch.status;
    if (patch.status === "booked") values.isSelected = true;
    if (patch.status === "rejected") values.isSelected = false;
  }
  if (patch.isSelected !== undefined) values.isSelected = patch.isSelected;
  if (patch.rating !== undefined) {
    values.rating = patch.rating ? Math.min(5, Math.max(1, Math.round(patch.rating))) : null;
  }
  if (patch.pros !== undefined) values.pros = patch.pros.map((s) => s.trim()).filter(Boolean);
  if (patch.cons !== undefined) values.cons = patch.cons.map((s) => s.trim()).filter(Boolean);
  if (patch.capacity !== undefined) values.capacity = patch.capacity && patch.capacity > 0 ? patch.capacity : null;
  if (patch.headcountOverride !== undefined) values.headcountOverride = patch.headcountOverride;
  if (patch.contact !== undefined) values.contact = { ...existing.contact, ...patch.contact };
  if (patch.notes !== undefined) values.notes = patch.notes.trim();
  if (patch.venueOfferIds !== undefined) {
    values.venueOfferIds = [...new Set(patch.venueOfferIds.map((v) => v.trim()).filter(Boolean))];
  }

  const effectiveVenueIds = values.venueOfferIds ?? existing.venueOfferIds;

  db.transaction((tx) => {
    if (values.isSelected === true && !existing.isSelected && effectiveVenueIds.length === 0) {
      const siblings = tx
        .select()
        .from(offers)
        .where(and(eq(offers.categoryId, existing.categoryId), eq(offers.isSelected, true)))
        .all();
      for (const sib of siblings) {
        if (sib.id !== offerId && sib.status !== "booked" && sib.venueOfferIds.length === 0) {
          tx.update(offers).set({ isSelected: false }).where(eq(offers.id, sib.id)).run();
        }
      }
    }
    tx.update(offers).set(values).where(eq(offers.id, offerId)).run();
    recordAudit(tx, {
      projectId: existing.projectId,
      userId: actor.id,
      entity: "offer",
      entityId: offerId,
      action: "update",
      summary: values.vendorName ?? existing.vendorName,
    });
  });
}

/** Selects an offer as the active favorite in its category (or deselects it). */
export function selectOfferInCategory(
  db: Db,
  actor: Actor,
  offerId: string,
  selected: boolean,
): void {
  updateOffer(db, actor, offerId, { isSelected: selected });
}

export function deleteOffer(db: Db, actor: Actor, offerId: string): void {
  const existing = getOffer(db, offerId);
  if (!existing) throw new Error("Offer not found");
  db.transaction((tx) => {
    tx.delete(offers).where(eq(offers.id, offerId)).run();
    recordAudit(tx, {
      projectId: existing.projectId,
      userId: actor.id,
      entity: "offer",
      entityId: offerId,
      action: "delete",
      summary: existing.vendorName,
    });
  });
}

/**
 * Duplicates an offer and all of its cost items as an unselected scenario
 * ("what-if" variant) in the same category without altering active budget selection.
 */
export function duplicateOffer(
  db: Db,
  actor: Actor,
  sourceOfferId: string,
  customVendorName?: string,
): string {
  const source = getOffer(db, sourceOfferId);
  if (!source) throw new Error("Offer not found");
  const sourceItems = listCostItemsForOffers(db, [sourceOfferId]);

  const newOfferId = crypto.randomUUID();
  const suffix = actor.locale === "en" ? "Copy" : "Variante";
  const vendorName = customVendorName?.trim() || `${source.vendorName} (${suffix})`;
  const nextStatus: OfferStatus =
    source.status === "booked" ? "quoted" : source.status;

  db.transaction((tx) => {
    tx.insert(offers)
      .values({
        id: newOfferId,
        projectId: source.projectId,
        categoryId: source.categoryId,
        vendorName,
        status: nextStatus,
        isSelected: false,
        rating: source.rating,
        pros: [...source.pros],
        cons: [...source.cons],
        capacity: source.capacity,
        headcountOverride: source.headcountOverride
          ? { ...source.headcountOverride }
          : null,
        contact: { ...source.contact },
        notes: source.notes,
        venueOfferIds: [...source.venueOfferIds],
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();

    sourceItems.forEach((item, idx) => {
      tx.insert(costItems)
        .values({
          id: crypto.randomUUID(),
          offerId: newOfferId,
          categoryId: item.categoryId,
          label: item.label,
          type: item.type,
          amountCents: item.amountCents,
          quantity: item.quantity,
          percent: item.percent,
          percentBaseCategoryIds: [...item.percentBaseCategoryIds],
          groupPrices: item.groupPrices ? { ...item.groupPrices } : null,
          isOptional: item.isOptional,
          isEnabled: item.isEnabled,
          isExternal: item.isExternal,
          vendorOrigin: item.vendorOrigin,
          sortOrder: idx,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .run();
    });

    recordAudit(tx, {
      projectId: source.projectId,
      userId: actor.id,
      entity: "offer",
      entityId: newOfferId,
      action: "create",
      summary: vendorName,
    });
  });

  return newOfferId;
}

export interface CostItemInput {
  offerId: string;
  categoryId?: string;
  label: string;
  type: CostItemType;
  amountCents?: number;
  quantity?: number;
  percent?: number;
  percentBaseCategoryIds?: string[];
  groupPrices?: Record<string, number> | null;
  isOptional?: boolean;
  isEnabled?: boolean;
  isExternal?: boolean;
  vendorOrigin?: string;
  isPaid?: boolean;
  paidBy?: Payer;
  paidAt?: string | null;
}

export function createCostItem(db: Db, actor: Actor, input: CostItemInput): string {
  const offer = getOffer(db, input.offerId);
  if (!offer) throw new Error("Offer not found");
  const label = input.label.trim();
  if (!label) throw new Error("Item label is required");
  const categoryId = input.categoryId ?? offer.categoryId;
  const existing = listCostItemsForOffers(db, [offer.id]);
  const id = crypto.randomUUID();

  db.transaction((tx) => {
    tx.insert(costItems)
      .values({
        id,
        offerId: offer.id,
        categoryId,
        label,
        type: input.type,
        amountCents: Math.round(input.amountCents ?? 0),
        quantity: input.quantity ?? 1,
        percent: input.percent ?? 0,
        percentBaseCategoryIds: input.percentBaseCategoryIds ?? [],
        groupPrices: input.groupPrices ?? null,
        isOptional: input.isOptional ?? false,
        isEnabled: input.isOptional ? (input.isEnabled ?? true) : true,
        isExternal: input.isExternal ?? false,
        vendorOrigin: (input.vendorOrigin ?? "").trim(),
        isPaid: input.isPaid ?? false,
        paidBy: input.paidBy ?? "shared",
        paidAt: input.isPaid ? (input.paidAt ?? new Date().toISOString().slice(0, 10)) : null,
        sortOrder: existing.length,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();
    recordAudit(tx, {
      projectId: offer.projectId,
      userId: actor.id,
      entity: "cost_item",
      entityId: id,
      action: "create",
      summary: `${offer.vendorName}: ${label}`,
    });
  });

  return id;
}

export function updateCostItem(
  db: Db,
  actor: Actor,
  itemId: string,
  patch: Partial<Omit<CostItemInput, "offerId">>,
): void {
  const row = db.select().from(costItems).where(eq(costItems.id, itemId)).get();
  if (!row) throw new Error("Cost item not found");
  const offer = getOffer(db, row.offerId)!;

  const values: Partial<typeof costItems.$inferInsert> = {
    updatedAt: new Date().toISOString(),
    updatedBy: actor.id,
  };
  if (patch.categoryId !== undefined) values.categoryId = patch.categoryId;
  if (patch.label !== undefined) {
    const trimmed = patch.label.trim();
    if (!trimmed) throw new Error("Item label is required");
    values.label = trimmed;
  }
  if (patch.type !== undefined) values.type = patch.type;
  if (patch.amountCents !== undefined) values.amountCents = Math.round(patch.amountCents);
  if (patch.quantity !== undefined) values.quantity = patch.quantity;
  if (patch.percent !== undefined) values.percent = patch.percent;
  if (patch.percentBaseCategoryIds !== undefined) {
    values.percentBaseCategoryIds = patch.percentBaseCategoryIds;
  }
  if (patch.groupPrices !== undefined) values.groupPrices = patch.groupPrices;
  if (patch.isOptional !== undefined) {
    values.isOptional = patch.isOptional;
    if (!patch.isOptional && patch.isEnabled === undefined) {
      values.isEnabled = true;
    }
  }
  if (patch.isEnabled !== undefined) values.isEnabled = patch.isEnabled;
  if (patch.isExternal !== undefined) values.isExternal = patch.isExternal;
  if (patch.vendorOrigin !== undefined) values.vendorOrigin = patch.vendorOrigin.trim();
  if (patch.isPaid !== undefined) {
    values.isPaid = patch.isPaid;
    values.paidAt = patch.isPaid
      ? (patch.paidAt ?? row.paidAt ?? new Date().toISOString().slice(0, 10))
      : null;
  }
  if (patch.paidBy !== undefined) values.paidBy = patch.paidBy;

  db.transaction((tx) => {
    tx.update(costItems).set(values).where(eq(costItems.id, itemId)).run();
    recordAudit(tx, {
      projectId: offer.projectId,
      userId: actor.id,
      entity: "cost_item",
      entityId: itemId,
      action: "update",
      summary: `${offer.vendorName}: ${values.label ?? row.label}`,
    });
  });
}

export function deleteCostItem(db: Db, actor: Actor, itemId: string): void {
  const row = db.select().from(costItems).where(eq(costItems.id, itemId)).get();
  if (!row) throw new Error("Cost item not found");
  const offer = getOffer(db, row.offerId)!;
  db.transaction((tx) => {
    tx.delete(costItems).where(eq(costItems.id, itemId)).run();
    recordAudit(tx, {
      projectId: offer.projectId,
      userId: actor.id,
      entity: "cost_item",
      entityId: itemId,
      action: "delete",
      summary: `${offer.vendorName}: ${row.label}`,
    });
  });
}

/** Updates sort_order of cost items within an offer. */
export function reorderCostItems(
  db: Db,
  actor: Actor,
  offerId: string,
  orderedItemIds: readonly string[],
): void {
  if (orderedItemIds.length === 0) return;
  const now = new Date().toISOString();
  db.transaction((tx) => {
    orderedItemIds.forEach((id, idx) => {
      tx.update(costItems)
        .set({ sortOrder: idx, updatedAt: now, updatedBy: actor.id })
        .where(and(eq(costItems.offerId, offerId), eq(costItems.id, id)))
        .run();
    });
  });
}

/** Payment tracking for booked offers. */
export interface PaymentInput {
  offerId: string;
  label: string;
  amountCents: number;
  paidBy?: Payer;
  dueDate?: string | null;
  paidAt?: string | null;
}

export function createPayment(db: Db, actor: Actor, input: PaymentInput): string {
  const offer = getOffer(db, input.offerId);
  if (!offer) throw new Error("Offer not found");
  if (offer.status !== "booked") {
    throw new Error("Payments can only be recorded on booked offers");
  }
  const label = input.label.trim();
  if (!label) throw new Error("Payment label is required");
  const paidBy: Payer =
    input.paidBy === "bride" || input.paidBy === "groom" ? input.paidBy : "shared";
  const id = crypto.randomUUID();
  db.transaction((tx) => {
    tx.insert(payments)
      .values({
        id,
        offerId: offer.id,
        label,
        amountCents: Math.round(input.amountCents),
        paidBy,
        dueDate: input.dueDate || null,
        paidAt: input.paidAt || null,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .run();
    recordAudit(tx, {
      projectId: offer.projectId,
      userId: actor.id,
      entity: "payment",
      entityId: id,
      action: "create",
      summary: `${offer.vendorName}: ${label}`,
    });
  });
  return id;
}

export function togglePaymentPaid(
  db: Db,
  actor: Actor,
  paymentId: string,
  paidDate: string | null,
  paidBy?: Payer,
): void {
  const row = db.select().from(payments).where(eq(payments.id, paymentId)).get();
  if (!row) throw new Error("Payment not found");
  const offer = getOffer(db, row.offerId)!;
  const nextPaidBy =
    paidBy === "bride" || paidBy === "groom" || paidBy === "shared"
      ? paidBy
      : row.paidBy;
  db.transaction((tx) => {
    tx.update(payments)
      .set({
        paidAt: paidDate,
        paidBy: nextPaidBy,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.id,
      })
      .where(eq(payments.id, paymentId))
      .run();
    recordAudit(tx, {
      projectId: offer.projectId,
      userId: actor.id,
      entity: "payment",
      entityId: paymentId,
      action: "update",
      summary: `${offer.vendorName}: ${row.label} (${paidDate ? "paid" : "open"})`,
    });
  });
}

export function updatePaymentPayer(
  db: Db,
  actor: Actor,
  paymentId: string,
  paidBy: Payer,
): void {
  const row = db.select().from(payments).where(eq(payments.id, paymentId)).get();
  if (!row) throw new Error("Payment not found");
  const offer = getOffer(db, row.offerId)!;
  db.transaction((tx) => {
    tx.update(payments)
      .set({
        paidBy,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.id,
      })
      .where(eq(payments.id, paymentId))
      .run();
    recordAudit(tx, {
      projectId: offer.projectId,
      userId: actor.id,
      entity: "payment",
      entityId: paymentId,
      action: "update",
      summary: `${offer.vendorName}: ${row.label}`,
    });
  });
}

export function deletePayment(db: Db, actor: Actor, paymentId: string): void {
  const row = db.select().from(payments).where(eq(payments.id, paymentId)).get();
  if (!row) throw new Error("Payment not found");
  const offer = getOffer(db, row.offerId)!;
  db.transaction((tx) => {
    tx.delete(payments).where(eq(payments.id, paymentId)).run();
    recordAudit(tx, {
      projectId: offer.projectId,
      userId: actor.id,
      entity: "payment",
      entityId: paymentId,
      action: "delete",
      summary: `${offer.vendorName}: ${row.label}`,
    });
  });
}
