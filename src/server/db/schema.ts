import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import type {
  Circle,
  CostItemType,
  HeadcountMode,
  Meal,
  OfferStatus,
  Payer,
  Rsvp,
  Side,
} from "@/domain/types";

/** Columns shared by all user-editable tables. */
const timestamps = {
  createdAt: text("created_at").notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
};

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  locale: text("locale", { enum: ["de", "en"] }).notNull().default("de"),
  lastProjectId: text("last_project_id"),
  createdAt: timestamps.createdAt,
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(),
});

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  partner1: text("partner_1").notNull().default(""),
  partner2: text("partner_2").notNull().default(""),
  weddingDate: text("wedding_date"),
  venueCity: text("venue_city").notNull().default(""),
  totalBudgetCents: integer("total_budget_cents"),
  headcountMode: text("headcount_mode").$type<HeadcountMode>().notNull().default("guest_list"),
  archivedAt: text("archived_at"),
  ...timestamps,
});

export const ageGroups = sqliteTable(
  "age_groups",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    plannedCount: integer("planned_count").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("age_groups_project_idx").on(t.projectId)],
);

export const categories = sqliteTable(
  "categories",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    icon: text("icon").notNull().default("circle"),
    sortOrder: integer("sort_order").notNull().default(0),
    budgetCents: integer("budget_cents"),
    ...timestamps,
  },
  (t) => [index("categories_project_idx").on(t.projectId)],
);

export interface Contact {
  name: string;
  phone: string;
  email: string;
  website: string;
}

export const offers = sqliteTable(
  "offers",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    vendorName: text("vendor_name").notNull(),
    status: text("status").$type<OfferStatus>().notNull().default("requested"),
    isSelected: integer("is_selected", { mode: "boolean" }).notNull().default(false),
    rating: integer("rating"),
    pros: text("pros", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    cons: text("cons", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    capacity: integer("capacity"),
    headcountOverride: text("headcount_override", { mode: "json" }).$type<Record<string, number> | null>(),
    contact: text("contact", { mode: "json" })
      .$type<Contact>()
      .notNull()
      .default(sql`'{"name":"","phone":"","email":"","website":""}'`),
    notes: text("notes").notNull().default(""),
    venueOfferIds: text("venue_offer_ids", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    ...timestamps,
  },
  (t) => [index("offers_category_idx").on(t.categoryId), index("offers_project_idx").on(t.projectId)],
);

export const costItems = sqliteTable(
  "cost_items",
  {
    id: text("id").primaryKey(),
    offerId: text("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    type: text("type").$type<CostItemType>().notNull(),
    amountCents: integer("amount_cents").notNull().default(0),
    quantity: real("quantity").notNull().default(1),
    percent: real("percent").notNull().default(0),
    percentBaseCategoryIds: text("percent_base_category_ids", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    groupPrices: text("group_prices", { mode: "json" }).$type<Record<string, number> | null>(),
    isOptional: integer("is_optional", { mode: "boolean" }).notNull().default(false),
    isEnabled: integer("is_enabled", { mode: "boolean" }).notNull().default(true),
    isExternal: integer("is_external", { mode: "boolean" }).notNull().default(false),
    vendorOrigin: text("vendor_origin").notNull().default(""),
    isPaid: integer("is_paid", { mode: "boolean" }).notNull().default(false),
    paidBy: text("paid_by").$type<Payer>().notNull().default("shared"),
    paidAt: text("paid_at"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("cost_items_offer_idx").on(t.offerId)],
);

export const payments = sqliteTable(
  "payments",
  {
    id: text("id").primaryKey(),
    offerId: text("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    amountCents: integer("amount_cents").notNull(),
    paidBy: text("paid_by").$type<Payer>().notNull().default("shared"),
    dueDate: text("due_date"),
    paidAt: text("paid_at"),
    ...timestamps,
  },
  (t) => [index("payments_offer_idx").on(t.offerId)],
);

export const contributions = sqliteTable(
  "contributions",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    kind: text("kind", { enum: ["flat", "per_guest"] }).notNull().default("flat"),
    amountCents: integer("amount_cents").notNull().default(0),
    adultsOnly: integer("adults_only", { mode: "boolean" }).notNull().default(true),
    receivedAt: text("received_at"),
    notes: text("notes").notNull().default(""),
    ...timestamps,
  },
  (t) => [index("contributions_project_idx").on(t.projectId)],
);

export const guestGroups = sqliteTable(
  "guest_groups",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [uniqueIndex("guest_groups_project_name_idx").on(t.projectId, t.name)],
);

export const households = sqliteTable(
  "households",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    address: text("address").notNull().default(""),
    ...timestamps,
  },
  (t) => [uniqueIndex("households_project_name_idx").on(t.projectId, t.name)],
);

export const guests = sqliteTable(
  "guests",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    householdId: text("household_id").references(() => households.id, { onDelete: "set null" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull().default(""),
    groupName: text("group_name").notNull().default(""),
    ageGroupId: text("age_group_id")
      .notNull()
      .references(() => ageGroups.id, { onDelete: "restrict" }),
    rsvp: text("rsvp").$type<Rsvp>().notNull().default("pending"),
    meal: text("meal").$type<Meal>().notNull().default("unknown"),
    glutenFree: integer("gluten_free", { mode: "boolean" }).notNull().default(false),
    allergies: text("allergies").notNull().default(""),
    side: text("side").$type<Side>().notNull().default("both"),
    circle: text("circle").$type<Circle>().notNull().default("friends"),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    invitationSent: integer("invitation_sent", { mode: "boolean" }).notNull().default(false),
    notes: text("notes").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("guests_project_idx").on(t.projectId)],
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    dueDate: text("due_date"),
    relativeOffsetDays: integer("relative_offset_days"),
    assigneeId: text("assignee_id").references(() => users.id, { onDelete: "set null" }),
    doneAt: text("done_at"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("tasks_project_idx").on(t.projectId)],
);

export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: text("project_id"),
    userId: text("user_id"),
    entity: text("entity").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action", { enum: ["create", "update", "delete"] }).notNull(),
    summary: text("summary").notNull(),
    diff: text("diff", { mode: "json" }).$type<Record<string, unknown> | null>(),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("audit_project_idx").on(t.projectId, t.id)],
);
