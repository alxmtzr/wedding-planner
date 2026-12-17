"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import path from "node:path";
import { parseMoney } from "@/domain/money";
import { buildPresetGroupPrices } from "@/domain/headcount";
import { todayIso } from "@/domain/dates";
import type {
  AgeGroup,
  Circle,
  CostItemType,
  HeadcountMode,
  Meal,
  OfferStatus,
  Payer,
  Rsvp,
  Side,
} from "@/domain/types";
import { LOCALE_COOKIE } from "@/i18n/server";
import {
  authenticateUser,
  createSession,
  createUser,
  deleteSession,
  SESSION_COOKIE,
  setupFirstUser,
  updateUserPreferences,
} from "@/server/auth";
import { runDatabaseBackup } from "@/server/backup";
import { getConnection, getDb } from "@/server/db/client";
import { clearSessionCookie, getCurrentUser, requireUser, setSessionCookie } from "@/server/session";
import {
  createContribution,
  deleteContribution,
  updateContribution,
} from "@/server/services/contributions";
import {
  assignGuestsGroup,
  createGuest,
  createGuestGroup,
  deleteGuest,
  deleteGuestGroup,
  deleteHousehold,
  importProjectGuestsCsv,
  renameGuestGroup,
  reorderGuests,
  updateGuest,
  updateHousehold,
} from "@/server/services/guests";
import {
  createCostItem,
  createOffer,
  createPayment,
  deleteCostItem,
  deleteOffer,
  deletePayment,
  duplicateOffer,
  getOffer,
  reorderCostItems,
  selectOfferInCategory,
  togglePaymentPaid,
  updateCostItem,
  updateOffer,
  updatePaymentPayer,
} from "@/server/services/offers";
import {
  createAgeGroup,
  createCategory,
  createProject,
  deleteAgeGroup,
  deleteCategory,
  deleteProject,
  duplicateProject,
  listAgeGroups,
  listProjects,
  reorderCategories,
  setProjectArchived,
  updateAgeGroup,
  updateCategory,
  updateProject,
} from "@/server/services/projects";
import {
  applyTaskTemplate,
  createTask,
  deleteTask,
  reorderTasks,
  updateTask,
} from "@/server/services/tasks";

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

function moneyOrNull(fd: FormData, key: string): number | null {
  const raw = str(fd, key);
  if (!raw) return null;
  return parseMoney(raw);
}

/* ---------- Auth & Account ---------- */

export async function setupAction(_prev: { error?: string } | null, fd: FormData) {
  const db = getDb();
  const username = str(fd, "username");
  const displayName = str(fd, "displayName");
  const password = String(fd.get("password") ?? "");
  const locale = str(fd, "locale") === "en" ? "en" : "de";

  let user;
  try {
    user = await setupFirstUser(db, { username, displayName, password, locale });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "setup_failed" };
  }

  const session = createSession(db, user.id);
  await setSessionCookie(session.token, session.expiresAt);
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  redirect("/projects");
}

export async function loginAction(_prev: { error?: string } | null, fd: FormData) {
  const db = getDb();
  const username = str(fd, "username");
  const password = String(fd.get("password") ?? "");

  const user = await authenticateUser(db, username, password);
  if (!user) return { error: "invalid_credentials" };

  const session = createSession(db, user.id);
  await setSessionCookie(session.token, session.expiresAt);
  const store = await cookies();
  store.set(LOCALE_COOKIE, user.locale, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });

  if (user.lastProjectId) {
    redirect(`/p/${user.lastProjectId}`);
  }
  const active = listProjects(db, false);
  if (active.length === 1) {
    redirect(`/p/${active[0].id}`);
  }
  redirect("/projects");
}

export async function logoutAction() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(getDb(), token);
  await clearSessionCookie();
  redirect("/login");
}

export async function switchLocaleAction(locale: "de" | "en") {
  const user = await getCurrentUser();
  if (user) {
    updateUserPreferences(getDb(), user.id, { locale });
  }
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function updateProfileAction(fd: FormData) {
  const user = await requireUser();
  const displayName = str(fd, "displayName");
  const locale = str(fd, "locale") === "en" ? "en" : "de";
  updateUserPreferences(getDb(), user.id, { displayName, locale });
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function createAccountAction(_prev: { error?: string; ok?: boolean } | null, fd: FormData) {
  const actor = await requireUser();
  try {
    await createUser(getDb(), {
      username: str(fd, "username"),
      displayName: str(fd, "displayName"),
      password: String(fd.get("password") ?? ""),
      locale: str(fd, "locale") === "en" ? "en" : "de",
      actorId: actor.id,
    });
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed" };
  }
}

export async function runBackupNowAction() {
  await requireUser();
  const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "wedding.db");
  const backupDir = path.join(path.dirname(dbPath), "backups");
  const { sqlite } = getConnection();
  runDatabaseBackup(sqlite, backupDir);
  revalidatePath("/settings");
}

/* ---------- Projects, Age Groups & Categories ---------- */

export async function createProjectAction(fd: FormData) {
  const actor = await requireUser();
  const db = getDb();
  const id = createProject(db, actor, {
    name: str(fd, "name"),
    partner1: str(fd, "partner1"),
    partner2: str(fd, "partner2"),
    weddingDate: str(fd, "weddingDate") || null,
    venueCity: str(fd, "venueCity"),
    totalBudgetCents: moneyOrNull(fd, "totalBudget"),
    seedTasks: fd.get("seedTasks") === "on",
    locale: actor.locale,
  });
  updateUserPreferences(db, actor.id, { lastProjectId: id });
  redirect(`/p/${id}`);
}

export async function updateProjectAction(projectId: string, fd: FormData) {
  const actor = await requireUser();
  const modeRaw = str(fd, "headcountMode");
  const headcountMode: HeadcountMode | undefined =
    modeRaw === "guest_list" || modeRaw === "confirmed_only" ? modeRaw : undefined;

  updateProject(getDb(), actor, projectId, {
    name: fd.has("name") ? str(fd, "name") : undefined,
    partner1: fd.has("partner1") ? str(fd, "partner1") : undefined,
    partner2: fd.has("partner2") ? str(fd, "partner2") : undefined,
    weddingDate: fd.has("weddingDate") ? str(fd, "weddingDate") || null : undefined,
    venueCity: fd.has("venueCity") ? str(fd, "venueCity") : undefined,
    totalBudgetCents: fd.has("totalBudget") ? moneyOrNull(fd, "totalBudget") : undefined,
    headcountMode,
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function switchHeadcountModeAction(
  projectId: string,
  mode: HeadcountMode,
) {
  const actor = await requireUser();
  updateProject(getDb(), actor, projectId, { headcountMode: mode });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function duplicateProjectAction(sourceId: string, fd: FormData) {
  const actor = await requireUser();
  const db = getDb();
  const newId = duplicateProject(db, actor, sourceId, {
    name: str(fd, "name"),
    includeOffers: fd.get("includeOffers") === "on",
  });
  updateUserPreferences(db, actor.id, { lastProjectId: newId });
  redirect(`/p/${newId}`);
}

export async function toggleArchiveProjectAction(projectId: string, archived: boolean) {
  const actor = await requireUser();
  setProjectArchived(getDb(), actor, projectId, archived);
  revalidatePath("/projects");
}

export async function deleteProjectAction(projectId: string) {
  const actor = await requireUser();
  const db = getDb();
  deleteProject(db, actor, projectId);
  if (actor.lastProjectId === projectId) {
    updateUserPreferences(db, actor.id, { lastProjectId: null });
  }
  redirect("/projects");
}

export async function createAgeGroupAction(projectId: string, fd: FormData) {
  const actor = await requireUser();
  createAgeGroup(getDb(), actor, projectId, {
    name: str(fd, "name"),
    plannedCount: Number(str(fd, "plannedCount") || "0"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function updateAgeGroupAction(projectId: string, groupId: string, fd: FormData) {
  const actor = await requireUser();
  updateAgeGroup(getDb(), actor, groupId, {
    name: str(fd, "name"),
    plannedCount: Number(str(fd, "plannedCount") || "0"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteAgeGroupAction(projectId: string, groupId: string) {
  const actor = await requireUser();
  deleteAgeGroup(getDb(), actor, groupId);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function createCategoryAction(projectId: string, fd: FormData) {
  const actor = await requireUser();
  createCategory(getDb(), actor, projectId, {
    name: str(fd, "name"),
    icon: str(fd, "icon") || "tag",
    budgetCents: moneyOrNull(fd, "budget"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function updateCategoryAction(projectId: string, categoryId: string, fd: FormData) {
  const actor = await requireUser();
  updateCategory(getDb(), actor, categoryId, {
    name: str(fd, "name"),
    icon: str(fd, "icon") || undefined,
    budgetCents: moneyOrNull(fd, "budget"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteCategoryAction(projectId: string, categoryId: string) {
  const actor = await requireUser();
  deleteCategory(getDb(), actor, categoryId);
  revalidatePath(`/p/${projectId}`, "layout");
}

/* ---------- Offers, Cost Items & Payments ---------- */

export async function createOfferAction(projectId: string, categoryId: string, fd: FormData) {
  const actor = await requireUser();
  const status = (str(fd, "status") || "quoted") as OfferStatus;
  const ratingRaw = Number(str(fd, "rating") || "0");
  const capacityRaw = Number(str(fd, "capacity") || "0");
  const venueOfferIds = fd.getAll("venueOfferIds").map(String).filter(Boolean);
  const hasExplicitSelected = fd.has("isSelectedExplicit");
  const isSelected = hasExplicitSelected
    ? fd.get("isSelected") === "on"
    : venueOfferIds.length > 0
      ? true
      : fd.get("isSelected") === "on";
  const offerId = createOffer(getDb(), actor, {
    projectId,
    categoryId,
    vendorName: str(fd, "vendorName"),
    status,
    isSelected,
    rating: ratingRaw > 0 ? ratingRaw : null,
    capacity: capacityRaw > 0 ? capacityRaw : null,
    pros: str(fd, "pros").split(/\r?\n/),
    cons: str(fd, "cons").split(/\r?\n/),
    venueOfferIds,
    contact: {
      name: str(fd, "contactName"),
      phone: str(fd, "phone"),
      email: str(fd, "email"),
      website: str(fd, "website"),
    },
    notes: str(fd, "notes"),
  });
  redirect(`/p/${projectId}/offers/${offerId}`);
}

export async function updateOfferAction(projectId: string, offerId: string, fd: FormData) {
  const actor = await requireUser();
  const status = (str(fd, "status") || "quoted") as OfferStatus;
  const ratingRaw = Number(str(fd, "rating") || "0");
  const capacityRaw = Number(str(fd, "capacity") || "0");

  let headcountOverride: Record<string, number> | null = null;
  if (fd.get("useHeadcountOverride") === "on") {
    const map: Record<string, number> = {};
    for (const [key, val] of fd.entries()) {
      if (key.startsWith("hc_")) {
        const gid = key.slice(3);
        const n = Number(String(val).trim());
        if (!Number.isNaN(n) && n >= 0) map[gid] = Math.round(n);
      }
    }
    headcountOverride = map;
  }

  const venueOfferIds = fd.has("venueScopePresent")
    ? fd.getAll("venueOfferIds").map(String).filter(Boolean)
    : undefined;

  updateOffer(getDb(), actor, offerId, {
    vendorName: str(fd, "vendorName"),
    status,
    isSelected: fd.get("isSelected") === "on",
    rating: ratingRaw > 0 ? ratingRaw : null,
    capacity: capacityRaw > 0 ? capacityRaw : null,
    pros: str(fd, "pros").split(/\r?\n/),
    cons: str(fd, "cons").split(/\r?\n/),
    headcountOverride,
    venueOfferIds,
    contact: {
      name: str(fd, "contactName"),
      phone: str(fd, "phone"),
      email: str(fd, "email"),
      website: str(fd, "website"),
    },
    notes: str(fd, "notes"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function selectOfferAction(projectId: string, offerId: string, selected: boolean) {
  const actor = await requireUser();
  selectOfferInCategory(getDb(), actor, offerId, selected);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteOfferAction(projectId: string, categoryId: string, offerId: string) {
  const actor = await requireUser();
  deleteOffer(getDb(), actor, offerId);
  redirect(`/p/${projectId}/costs/${categoryId}`);
}

export async function duplicateOfferAction(projectId: string, offerId: string) {
  const actor = await requireUser();
  const newOfferId = duplicateOffer(getDb(), actor, offerId);
  redirect(`/p/${projectId}/offers/${newOfferId}`);
}

function parseItemForm(fd: FormData, projectAgeGroups: readonly Pick<AgeGroup, "id" | "name">[]) {
  const type = (str(fd, "type") || "flat") as CostItemType;
  let amountCents = parseMoney(str(fd, "amount")) ?? 0;

  const rawQty = str(fd, "quantity").replace(",", ".");
  const parsedQty = rawQty === "" ? 1 : Number(rawQty);
  const quantity = Number.isFinite(parsedQty) && parsedQty >= 0 ? parsedQty : 1;

  const rawPct = str(fd, "percent").replace(",", ".");
  const parsedPct = rawPct === "" ? 0 : Number(rawPct);
  const percent = Number.isFinite(parsedPct) && parsedPct >= 0 ? parsedPct : 0;

  const percentBaseCategoryIds = fd.getAll("percentBaseCategoryIds").map(String).filter(Boolean);

  let groupPrices: Record<string, number> | null = null;
  if (type === "per_person") {
    const mode = str(fd, "perPersonMode");
    if (mode === "adults_only" || mode === "half_kids") {
      groupPrices = buildPresetGroupPrices(mode, amountCents, projectAgeGroups);
    } else if (mode === "custom" || (!mode && fd.get("useGroupPrices") === "on")) {
      const map: Record<string, number> = {};
      for (const [key, val] of fd.entries()) {
        if (key.startsWith("gp_")) {
          const gid = key.slice(3);
          const parsed = parseMoney(String(val));
          if (parsed !== null) map[gid] = parsed;
        }
      }
      groupPrices = map;
      if (amountCents === 0) {
        const maxGroupPrice = Math.max(0, ...Object.values(map));
        if (maxGroupPrice > 0) amountCents = maxGroupPrice;
      }
    }
  }

  const isExternal = fd.get("isExternal") === "on";
  const vendorOrigin = isExternal ? str(fd, "vendorOrigin") : "";
  const isPaid = fd.get("isPaid") === "on";
  const paidBy = parsePayer(str(fd, "paidBy"));

  return {
    categoryId: str(fd, "categoryId") || undefined,
    label: str(fd, "label"),
    type,
    amountCents,
    quantity,
    percent,
    percentBaseCategoryIds,
    groupPrices,
    isOptional: fd.get("isOptional") === "on",
    isExternal,
    vendorOrigin,
    isPaid,
    paidBy,
    paidAt: isPaid ? todayIso() : null,
  };
}

export async function createCostItemAction(projectId: string, offerId: string, fd: FormData) {
  const actor = await requireUser();
  const db = getDb();
  const parsed = parseItemForm(fd, listAgeGroups(db, projectId));
  createCostItem(db, actor, {
    offerId,
    ...parsed,
    isEnabled: true,
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function updateCostItemAction(projectId: string, itemId: string, fd: FormData) {
  const actor = await requireUser();
  const db = getDb();
  const parsed = parseItemForm(fd, listAgeGroups(db, projectId));
  updateCostItem(db, actor, itemId, parsed);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function toggleCostItemEnabledAction(
  projectId: string,
  itemId: string,
  enabled: boolean,
) {
  const actor = await requireUser();
  updateCostItem(getDb(), actor, itemId, { isEnabled: enabled });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function toggleCostItemPaidAction(
  projectId: string,
  itemId: string,
  isPaid: boolean,
  paidBy?: Payer,
) {
  const actor = await requireUser();
  updateCostItem(getDb(), actor, itemId, {
    isPaid,
    ...(paidBy ? { paidBy } : {}),
    paidAt: isPaid ? todayIso() : null,
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteCostItemAction(projectId: string, itemId: string) {
  const actor = await requireUser();
  deleteCostItem(getDb(), actor, itemId);
  revalidatePath(`/p/${projectId}`, "layout");
}

function parsePayer(raw: string): Payer {
  return raw === "bride" || raw === "groom" ? raw : "shared";
}

export async function createPaymentAction(projectId: string, offerId: string, fd: FormData) {
  const actor = await requireUser();
  const amountCents = parseMoney(str(fd, "amount")) ?? 0;
  createPayment(getDb(), actor, {
    offerId,
    label: str(fd, "label"),
    amountCents,
    paidBy: parsePayer(str(fd, "paidBy")),
    dueDate: str(fd, "dueDate") || null,
    paidAt: fd.get("paidNow") === "on" ? todayIso() : null,
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function quickPayOfferAction(
  projectId: string,
  offerId: string,
  label: string,
  amountCents: number,
  paidBy: Payer,
) {
  const actor = await requireUser();
  const db = getDb();
  const existing = getOffer(db, offerId);
  if (!existing) throw new Error("Offer not found");
  if (existing.status !== "booked") {
    updateOffer(db, actor, offerId, { status: "booked" });
  }
  createPayment(db, actor, {
    offerId,
    label,
    amountCents,
    paidBy,
    paidAt: todayIso(),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function togglePaymentPaidAction(
  projectId: string,
  paymentId: string,
  markPaid: boolean,
  paidBy?: Payer,
) {
  const actor = await requireUser();
  togglePaymentPaid(getDb(), actor, paymentId, markPaid ? todayIso() : null, paidBy);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function updatePaymentPayerAction(
  projectId: string,
  paymentId: string,
  paidBy: Payer,
) {
  const actor = await requireUser();
  updatePaymentPayer(getDb(), actor, paymentId, paidBy);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deletePaymentAction(projectId: string, paymentId: string) {
  const actor = await requireUser();
  deletePayment(getDb(), actor, paymentId);
  revalidatePath(`/p/${projectId}`, "layout");
}

/* ---------- Contributions & Gifts ---------- */

export async function createContributionAction(projectId: string, fd: FormData) {
  const actor = await requireUser();
  const amountCents = parseMoney(str(fd, "amount")) ?? 0;
  const kind = str(fd, "kind") === "per_guest" ? "per_guest" : "flat";
  const adultsOnly = fd.get("adultsOnly") === "on";
  createContribution(getDb(), actor, {
    projectId,
    label: str(fd, "label"),
    kind,
    amountCents,
    adultsOnly,
    receivedAt: fd.get("receivedNow") === "on" ? todayIso() : null,
    notes: str(fd, "notes"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function updateContributionAction(
  projectId: string,
  contributionId: string,
  fd: FormData,
) {
  const actor = await requireUser();
  const amountCents = parseMoney(str(fd, "amount")) ?? 0;
  const kind = str(fd, "kind") === "per_guest" ? "per_guest" : "flat";
  const adultsOnly = fd.get("adultsOnly") === "on";
  updateContribution(getDb(), actor, contributionId, {
    label: str(fd, "label"),
    kind,
    amountCents,
    adultsOnly,
    receivedAt: fd.get("receivedNow") === "on" ? todayIso() : null,
    notes: str(fd, "notes"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function toggleContributionReceivedAction(
  projectId: string,
  contributionId: string,
  markReceived: boolean,
) {
  const actor = await requireUser();
  updateContribution(getDb(), actor, contributionId, {
    receivedAt: markReceived ? todayIso() : null,
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteContributionAction(
  projectId: string,
  contributionId: string,
) {
  const actor = await requireUser();
  deleteContribution(getDb(), actor, contributionId);
  revalidatePath(`/p/${projectId}`, "layout");
}

/* ---------- Guests & Households ---------- */

export async function createGuestAction(projectId: string, fd: FormData) {
  const actor = await requireUser();
  createGuest(getDb(), actor, {
    projectId,
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
    groupName: str(fd, "groupName"),
    ageGroupId: str(fd, "ageGroupId"),
    householdName: str(fd, "householdName"),
    householdAddress: str(fd, "householdAddress"),
    rsvp: (str(fd, "rsvp") || "pending") as Rsvp,
    meal: (str(fd, "meal") || "unknown") as Meal,
    glutenFree: fd.get("glutenFree") === "on",
    allergies: str(fd, "allergies"),
    side: (str(fd, "side") || "both") as Side,
    circle: (str(fd, "circle") || "friends") as Circle,
    phone: str(fd, "phone"),
    email: str(fd, "email"),
    invitationSent: fd.get("invitationSent") === "on",
    notes: str(fd, "notes"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function updateGuestAction(projectId: string, guestId: string, fd: FormData) {
  const actor = await requireUser();
  updateGuest(getDb(), actor, guestId, {
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
    groupName: str(fd, "groupName"),
    ageGroupId: str(fd, "ageGroupId"),
    householdName: str(fd, "householdName"),
    rsvp: (str(fd, "rsvp") || "pending") as Rsvp,
    meal: (str(fd, "meal") || "unknown") as Meal,
    glutenFree: fd.get("glutenFree") === "on",
    allergies: str(fd, "allergies"),
    side: (str(fd, "side") || "both") as Side,
    circle: (str(fd, "circle") || "friends") as Circle,
    phone: str(fd, "phone"),
    email: str(fd, "email"),
    invitationSent: fd.get("invitationSent") === "on",
    notes: str(fd, "notes"),
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function quickGuestRsvpAction(projectId: string, guestId: string, rsvp: Rsvp) {
  const actor = await requireUser();
  updateGuest(getDb(), actor, guestId, { rsvp });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteGuestAction(projectId: string, guestId: string) {
  const actor = await requireUser();
  deleteGuest(getDb(), actor, guestId);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function householdRsvpAction(projectId: string, householdId: string, rsvp: Rsvp) {
  const actor = await requireUser();
  updateHousehold(getDb(), actor, householdId, { rsvpAll: rsvp });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteHouseholdAction(projectId: string, householdId: string) {
  const actor = await requireUser();
  deleteHousehold(getDb(), actor, householdId);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function assignGuestsGroupAction(
  projectId: string,
  guestIds: string[],
  groupName: string,
) {
  const actor = await requireUser();
  assignGuestsGroup(getDb(), actor, projectId, guestIds, groupName);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function renameGuestGroupAction(
  projectId: string,
  oldGroupName: string,
  newGroupName: string,
) {
  const actor = await requireUser();
  renameGuestGroup(getDb(), actor, projectId, oldGroupName, newGroupName);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function createGuestGroupAction(projectId: string, fd: FormData) {
  const actor = await requireUser();
  createGuestGroup(getDb(), actor, projectId, str(fd, "name"));
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function renameGuestGroupFormAction(
  projectId: string,
  oldGroupName: string,
  fd: FormData,
) {
  const actor = await requireUser();
  renameGuestGroup(getDb(), actor, projectId, oldGroupName, str(fd, "name"));
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteGuestGroupAction(projectId: string, groupId: string) {
  const actor = await requireUser();
  deleteGuestGroup(getDb(), actor, groupId);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function reorderGuestsAction(
  projectId: string,
  ordered: { id: string; groupName?: string }[],
) {
  const actor = await requireUser();
  reorderGuests(getDb(), actor, projectId, ordered);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function importGuestsCsvAction(projectId: string, fd: FormData) {
  const actor = await requireUser();
  let csvText = str(fd, "csvText");
  const file = fd.get("csvFile");
  if (!csvText && file instanceof File && file.size > 0) {
    csvText = await file.text();
  }
  const res = importProjectGuestsCsv(getDb(), actor, projectId, csvText);
  revalidatePath(`/p/${projectId}`, "layout");
  return res;
}

/* ---------- Tasks ---------- */

export async function createTaskAction(projectId: string, fd: FormData) {
  const actor = await requireUser();
  const offsetRaw = str(fd, "relativeOffsetDays");
  createTask(getDb(), actor, {
    projectId,
    title: str(fd, "title"),
    notes: str(fd, "notes"),
    dueDate: str(fd, "dueDate") || null,
    relativeOffsetDays: offsetRaw !== "" ? Number(offsetRaw) : null,
    assigneeId: str(fd, "assigneeId") || null,
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function updateTaskAction(projectId: string, taskId: string, fd: FormData) {
  const actor = await requireUser();
  const offsetRaw = str(fd, "relativeOffsetDays");
  updateTask(getDb(), actor, taskId, {
    title: str(fd, "title"),
    notes: str(fd, "notes"),
    dueDate: str(fd, "dueDate") || null,
    relativeOffsetDays: offsetRaw !== "" ? Number(offsetRaw) : null,
    assigneeId: str(fd, "assigneeId") || null,
  });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function toggleTaskDoneAction(projectId: string, taskId: string, done: boolean) {
  const actor = await requireUser();
  updateTask(getDb(), actor, taskId, { done });
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function deleteTaskAction(projectId: string, taskId: string) {
  const actor = await requireUser();
  deleteTask(getDb(), actor, taskId);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function applyTaskTemplateAction(projectId: string) {
  const actor = await requireUser();
  applyTaskTemplate(getDb(), actor, projectId, actor.locale);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function reorderTasksAction(projectId: string, orderedTaskIds: string[]) {
  const actor = await requireUser();
  reorderTasks(getDb(), actor, projectId, orderedTaskIds);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function reorderCostItemsAction(
  projectId: string,
  offerId: string,
  orderedItemIds: string[],
) {
  const actor = await requireUser();
  reorderCostItems(getDb(), actor, offerId, orderedItemIds);
  revalidatePath(`/p/${projectId}`, "layout");
}

export async function reorderCategoriesAction(
  projectId: string,
  orderedCategoryIds: string[],
) {
  const actor = await requireUser();
  reorderCategories(getDb(), actor, projectId, orderedCategoryIds);
  revalidatePath(`/p/${projectId}`, "layout");
}
