import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listAuditFeed, recordAudit } from "./audit";
import {
  createContribution,
  deleteContribution,
  listContributions,
  updateContribution,
} from "./services/contributions";
import {
  authenticateUser,
  countUsers,
  createSession,
  createUser,
  deleteSession,
  listUsers,
  resetUserPassword,
  setupFirstUser,
  updateUserPreferences,
  validateSession,
} from "./auth";
import { runDatabaseBackup } from "./backup";
import { openDatabase } from "./db/client";
import {
  assignGuestsGroup,
  createGuest,
  createGuestGroup,
  deleteGuest,
  deleteGuestGroup,
  deleteHousehold,
  exportProjectGuestsCsv,
  importProjectGuestsCsv,
  listGuestGroups,
  listGuests,
  listHouseholds,
  renameGuestGroup,
  reorderGuests,
  updateGuest,
  updateHousehold,
} from "./services/guests";
import {
  createCostItem,
  createOffer,
  createPayment,
  deleteCostItem,
  deleteOffer,
  deletePayment,
  duplicateOffer,
  getOffer,
  listCostItemsForOffers,
  listOffersForCategory,
  listPaymentsForOffers,
  reorderCostItems,
  selectOfferInCategory,
  togglePaymentPaid,
  updateCostItem,
  updateOffer,
  updatePaymentPayer,
} from "./services/offers";
import {
  createAgeGroup,
  createCategory,
  createProject,
  deleteAgeGroup,
  deleteCategory,
  deleteProject,
  duplicateProject,
  listAgeGroups,
  listCategories,
  listProjects,
  reorderCategories,
  setProjectArchived,
  updateAgeGroup,
  updateCategory,
  updateProject,
} from "./services/projects";
import {
  buildOfferExportBundle,
  exportAllDataJson,
  getProjectSnapshot,
} from "./services/summary";
import {
  applyTaskTemplate,
  createTask,
  deleteTask,
  listTasks,
  reorderTasks,
  updateTask,
} from "./services/tasks";

describe("server services & database integration", () => {
  it("handles first-start setup, authentication, rolling sessions and password reset", async () => {
    const { db, sqlite } = openDatabase(":memory:");
    try {
      expect(countUsers(db)).toBe(0);
      const sam = await setupFirstUser(db, {
        username: "Sam",
        displayName: "Sam",
        password: "secret",
        locale: "de",
      });
      expect(sam.username).toBe("sam");
      expect(countUsers(db)).toBe(1);

      // Setup cannot run twice.
      await expect(
        setupFirstUser(db, { username: "other", displayName: "Other", password: "secret" }),
      ).rejects.toThrow("Setup already completed");

      // Second user created via settings.
      const partner = await createUser(db, {
        username: "robin",
        displayName: "Robin",
        password: "secret",
        locale: "en",
        actorId: sam.id,
      });
      expect(listUsers(db)).toHaveLength(2);

      // Login checks.
      expect(await authenticateUser(db, "SAM", "secret")).toMatchObject({ id: sam.id });
      expect(await authenticateUser(db, "sam", "wrong")).toBeNull();
      expect(await authenticateUser(db, "missing", "secret")).toBeNull();

      // Session lifecycle + rolling refresh + expiry.
      const now = new Date("2026-12-05T12:00:00Z");
      const { token } = createSession(db, sam.id, now);
      expect(validateSession(db, token, new Date("2026-12-20T12:00:00Z"))?.id).toBe(sam.id);
      expect(validateSession(db, token, new Date("2028-01-01T12:00:00Z"))).toBeNull();

      const s2 = createSession(db, partner.id, now);
      deleteSession(db, s2.token);
      expect(validateSession(db, s2.token, now)).toBeNull();

      // Preferences & password reset revoking sessions.
      updateUserPreferences(db, sam.id, { displayName: "Samuel", locale: "en" });
      const s3 = createSession(db, sam.id, now);
      await resetUserPassword(db, "sam", "newpass");
      expect(validateSession(db, s3.token, now)).toBeNull();
      expect(await authenticateUser(db, "sam", "newpass")).toMatchObject({
        displayName: "Samuel",
        locale: "en",
      });
    } finally {
      sqlite.close();
    }
  });

  it("rolls back audit entries if a transaction throws", async () => {
    const { db, sqlite } = openDatabase(":memory:");
    try {
      const actor = await setupFirstUser(db, {
        username: "sam",
        displayName: "Sam",
        password: "secret",
      });
      const pid = createProject(db, actor, { name: "Test Wedding", seedTasks: false });
      const before = listAuditFeed(db, pid).length;

      expect(() =>
        db.transaction((tx) => {
          recordAudit(tx, {
            projectId: pid,
            userId: actor.id,
            entity: "offer",
            entityId: "temp",
            action: "create",
            summary: "Should roll back",
          });
          throw new Error("boom");
        }),
      ).toThrow("boom");

      expect(listAuditFeed(db, pid)).toHaveLength(before);
    } finally {
      sqlite.close();
    }
  });

  it("manages projects, offers, items, payments, guests, tasks, duplication and snapshot", async () => {
    const { db, sqlite } = openDatabase(":memory:");
    try {
      const sam = await setupFirstUser(db, {
        username: "sam",
        displayName: "Sam",
        password: "secret",
        locale: "de",
      });
      const robin = await createUser(db, {
        username: "robin",
        displayName: "Robin",
        password: "secret",
        locale: "en",
        actorId: sam.id,
      });

      const pid = createProject(db, sam, {
        name: "Unsere Hochzeit",
        partner1: "Sam",
        partner2: "Robin",
        weddingDate: "2027-06-12",
        venueCity: "München",
        totalBudgetCents: 2_500_000,
      });

      const groups = listAgeGroups(db, pid);
      expect(groups.map((g) => g.name)).toEqual(["Baby", "Kind", "Erwachsener"]);

      // Add and remove an extra custom age group ("Kleinkind").
      const toddlerId = createAgeGroup(db, sam, pid, { name: "Kleinkind", plannedCount: 3 });
      updateAgeGroup(db, sam, toddlerId, { plannedCount: 4 });
      deleteAgeGroup(db, sam, toddlerId);
      expect(listAgeGroups(db, pid)).toHaveLength(3);

      // Categories & budgets.
      const cats = listCategories(db, pid);
      const locationCat = cats.find((c) => c.name === "Location")!;
      const cateringCat = cats.find((c) => c.name.startsWith("Catering"))!;
      updateCategory(db, sam, locationCat.id, { budgetCents: 1_200_000 });
      const customCatId = createCategory(db, robin, pid, { name: "Fotobox", budgetCents: 50_000 });
      deleteCategory(db, robin, customCatId);

      // Two competing venue offers.
      const castleId = createOffer(db, sam, {
        projectId: pid,
        categoryId: locationCat.id,
        vendorName: "Schloss Seeblick",
        status: "visited",
        isSelected: true,
        rating: 5,
        pros: ["Seeblick", "Eigenes Standesamt"],
        cons: ["Sperrstunde 2 Uhr"],
        capacity: 100,
      });
      createCostItem(db, sam, {
        offerId: castleId,
        categoryId: locationCat.id,
        label: "Saalmiete",
        type: "flat",
        amountCents: 300_000,
      });
      const menuItemId = createCostItem(db, sam, {
        offerId: castleId,
        categoryId: cateringCat.id,
        label: "Menü & Getränke",
        type: "per_person",
        amountCents: 9_500,
        groupPrices: { [groups[0].id]: 0, [groups[1].id]: 4_500 },
      });
      const optItemId = createCostItem(db, robin, {
        offerId: castleId,
        categoryId: locationCat.id,
        label: "Mitternachtssnack",
        type: "flat",
        amountCents: 45_000,
        isOptional: true,
        isEnabled: false,
      });

      const barnId = createOffer(db, robin, {
        projectId: pid,
        categoryId: locationCat.id,
        vendorName: "Gutshof Sonnental",
        status: "quoted",
      });
      createCostItem(db, robin, {
        offerId: barnId,
        categoryId: locationCat.id,
        label: "Pauschale",
        type: "flat",
        amountCents: 450_000,
      });
      expect(listOffersForCategory(db, locationCat.id)).toHaveLength(2);

      // Selecting barn unselects castle; booking castle selects it again and allows payments.
      selectOfferInCategory(db, robin, barnId, true);
      expect(getOffer(db, castleId)!.isSelected).toBe(false);
      expect(() =>
        createPayment(db, sam, { offerId: barnId, label: "Anzahlung", amountCents: 50_000 }),
      ).toThrow("booked offers");

      updateOffer(db, sam, castleId, { status: "booked" });
      expect(getOffer(db, castleId)!.isSelected).toBe(true);
      updateCostItem(db, sam, optItemId, { isEnabled: true });
      deleteCostItem(db, sam, optItemId);
      updateCostItem(db, sam, menuItemId, { amountCents: 10_000 });

      const depositId = createPayment(db, sam, {
        offerId: castleId,
        label: "Anzahlung 30%",
        amountCents: 250_000,
        paidBy: "bride",
        dueDate: "2026-12-20",
      });
      const balanceId = createPayment(db, sam, {
        offerId: castleId,
        label: "Restzahlung",
        amountCents: 750_000,
        dueDate: "2027-06-01",
      });
      togglePaymentPaid(db, robin, depositId, "2026-12-05");
      expect(listPaymentsForOffers(db, [castleId])).toHaveLength(2);

      // Guests, households, bulk RSVP and CSV round trip.
      const adultGroup = groups[2];
      const annaId = createGuest(db, sam, {
        projectId: pid,
        firstName: "Anna",
        lastName: "Müller",
        ageGroupId: adultGroup.id,
        householdName: "Familie Müller",
        rsvp: "pending",
        meal: "unknown",
      });
      updateGuest(db, robin, annaId, { meal: "vegetarian", glutenFree: true });
      const hh = listHouseholds(db, pid)[0];
      updateHousehold(db, robin, hh.id, { address: "Hauptstr. 1", rsvpAll: "yes" });
      expect(listGuests(db, pid)[0].rsvp).toBe("yes");

      const csv = exportProjectGuestsCsv(db, pid);
      const imported = importProjectGuestsCsv(
        db,
        sam,
        pid,
        "first_name;last_name;age_group;rsvp\nTom;Weber;Erwachsener;yes\nLea;Weber;Kind;no",
      );
      expect(imported).toEqual({ imported: 2, errors: [] });
      expect(csv).toContain("Anna");
      expect(listGuests(db, pid)).toHaveLength(3);

      // Preconfigured & custom guest groups: seeded defaults, create, bulk assign, rename & delete.
      expect(listGuestGroups(db, pid).map((g) => g.name)).toContain("Familie Sam");
      createGuestGroup(db, sam, pid, "Sportverein");
      const sportGroup = listGuestGroups(db, pid).find((g) => g.name === "Sportverein")!;
      deleteGuestGroup(db, sam, sportGroup.id);

      assignGuestsGroup(db, sam, pid, [annaId], "Freunde Studium");
      renameGuestGroup(db, robin, pid, "Freunde Studium", "Kommilitonen");
      expect(listGuests(db, pid).find((g) => g.id === annaId)?.groupName).toBe("Kommilitonen");
      expect(listGuestGroups(db, pid).map((g) => g.name)).toContain("Kommilitonen");

      // Reorder guests & move across groups in a single transaction.
      const beforeGuests = listGuests(db, pid);
      const reversedGuests = [...beforeGuests].reverse().map((g, idx) => ({
        id: g.id,
        groupName: idx === 0 ? "Ehrengäste" : g.groupName,
      }));
      reorderGuests(db, sam, pid, reversedGuests);
      const afterGuests = listGuests(db, pid);
      expect(afterGuests.map((g) => g.id)).toEqual(reversedGuests.map((g) => g.id));
      expect(afterGuests[0]?.groupName).toBe("Ehrengäste");
      expect(listGuestGroups(db, pid).map((g) => g.name)).toContain("Ehrengäste");

      // Verify default guest_list headcount and confirmed_only mode on snapshot calculations.
      const snap = getProjectSnapshot(db, pid, "2026-12-05")!;
      // Expected guests: Anna (adult, yes) + Tom (adult, yes). Lea declined.
      expect(snap.projectHeadcountTotal).toBe(2);
      // Castle: 300_000 flat + 2 * 10_000 menu = 320_000.
      expect(snap.budget.bookedCents).toBe(320_000);
      expect(snap.budget.paidCents).toBe(250_000);
      expect(snap.budget.openCents).toBe(70_000);
      expect(snap.settlement.bridePaidCents).toBe(250_000);
      expect(snap.settlement.debtor).toBe("groom");
      expect(snap.settlement.settlementCents).toBe(125_000);
      updatePaymentPayer(db, sam, depositId, "shared");
      expect(getProjectSnapshot(db, pid, "2026-12-05")!.settlement.settlementCents).toBe(0);
      expect(snap.auditFeed.some((a) => a.actorName === "Robin")).toBe(true);

      updateProject(db, sam, pid, { headcountMode: "confirmed_only" });
      expect(getProjectSnapshot(db, pid, "2026-12-05")!.projectHeadcountTotal).toBe(2);
      updateProject(db, sam, pid, { headcountMode: "guest_list" });

      // Tasks & template idempotency.
      expect(listTasks(db, pid).length).toBeGreaterThan(35);
      expect(applyTaskTemplate(db, sam, pid, "de")).toBe(0);
      const customTaskId = createTask(db, robin, {
        projectId: pid,
        title: "Ringe gravieren",
        dueDate: "2026-12-10",
        assigneeId: sam.id,
      });
      updateTask(db, sam, customTaskId, { done: true });
      deleteTask(db, sam, customTaskId);

      // Drag-and-drop reorder persistence for tasks, cost items and categories.
      const beforeTasks = listTasks(db, pid);
      const swappedTaskIds = [beforeTasks[1].id, beforeTasks[0].id, ...beforeTasks.slice(2).map((t) => t.id)];
      reorderTasks(db, sam, pid, swappedTaskIds);
      expect(listTasks(db, pid).slice(0, 2).map((t) => t.id)).toEqual([
        beforeTasks[1].id,
        beforeTasks[0].id,
      ]);

      const castleItems = listCostItemsForOffers(db, [castleId]);
      const reversedItemIds = [...castleItems].reverse().map((i) => i.id);
      reorderCostItems(db, sam, castleId, reversedItemIds);
      expect(listCostItemsForOffers(db, [castleId]).map((i) => i.id)).toEqual(reversedItemIds);

      // Duplicate individual offer ("what-if" scenario): clones items, resets booked->quoted & unselected.
      const castleVariantId = duplicateOffer(db, sam, castleId);
      const castleVariant = getOffer(db, castleVariantId)!;
      expect(castleVariant.vendorName).toBe("Schloss Seeblick (Variante)");
      expect(castleVariant.status).toBe("quoted");
      expect(castleVariant.isSelected).toBe(false);
      expect(getOffer(db, castleId)!.isSelected).toBe(true);
      expect(listCostItemsForOffers(db, [castleVariantId])).toHaveLength(castleItems.length);
      expect(listPaymentsForOffers(db, [castleVariantId])).toHaveLength(0);
      deleteOffer(db, sam, castleVariantId);

      const currentCats = listCategories(db, pid);
      const swappedCatIds = [currentCats[1].id, currentCats[0].id, ...currentCats.slice(2).map((c) => c.id)];
      reorderCategories(db, sam, pid, swappedCatIds);
      expect(listCategories(db, pid).slice(0, 2).map((c) => c.id)).toEqual([
        currentCats[1].id,
        currentCats[0].id,
      ]);

      // Duplicate project: copies structure & offers when requested, never guests or payments.
      const copyId = duplicateProject(db, sam, pid, {
        name: "Kopie",
        includeOffers: true,
      });
      expect(listGuests(db, copyId)).toHaveLength(0);
      const copyOffers = getProjectSnapshot(db, copyId)!.offers;
      expect(copyOffers).toHaveLength(2);
      expect(listCostItemsForOffers(db, copyOffers.map((o) => o.offer.id)).length).toBeGreaterThan(0);
      expect(listPaymentsForOffers(db, copyOffers.map((o) => o.offer.id))).toHaveLength(0);

      // Archive, restore, delete, JSON export.
      setProjectArchived(db, sam, copyId, true);
      expect(listProjects(db, false)).toHaveLength(1);
      expect(listProjects(db, true)).toHaveLength(2);
      const exported = exportAllDataJson(db);
      expect(exported.projects).toHaveLength(2);

      const castleExport = buildOfferExportBundle(db, pid, castleId, "de", "2026-12-06")!;
      expect(castleExport.filenameBase).toContain("Schloss-Seeblick");
      expect(castleExport.txt).toContain("SCHLOSS SEEBLICK");
      expect(castleExport.xlsx[0]).toBe(0x50);

      // Flat financial contributions (gifts & family support) offset planned net costs.
      const contribId = createContribution(db, sam, {
        projectId: pid,
        label: "Zuschuss Eltern",
        amountCents: 100_000,
        receivedAt: "2026-12-05",
      });
      updateContribution(db, robin, contribId, { amountCents: 120_000 });
      expect(listContributions(db, pid)).toHaveLength(1);
      const snapWithContrib = getProjectSnapshot(db, pid, "2026-12-05")!;
      expect(snapWithContrib.budget.contributionsCents).toBe(120_000);
      expect(snapWithContrib.budget.contributionsReceivedCents).toBe(120_000);
      expect(snapWithContrib.budget.netPlannedCents).toBe(
        snapWithContrib.budget.plannedCents - 120_000,
      );
      deleteContribution(db, sam, contribId);
      expect(listContributions(db, pid)).toHaveLength(0);

      // Per-guest gift estimate ("50 € per adult"): excludes children and tracks live headcount!
      const childGroup = groups[1];
      const kidId = createGuest(db, sam, {
        projectId: pid,
        firstName: "Mia",
        lastName: "Weber",
        ageGroupId: childGroup.id,
        rsvp: "yes",
      });
      const perGuestGiftId = createContribution(db, sam, {
        projectId: pid,
        label: "Geldgeschenke p. P.",
        kind: "per_guest",
        amountCents: 5_000,
        adultsOnly: true,
      });
      // Only 2 adults (Anna + Tom) are expected/confirmed; Mia (Kind) is excluded.
      const snapPerGuest = getProjectSnapshot(db, pid, "2026-12-05")!;
      expect(snapPerGuest.budget.contributionsCents).toBe(10_000);
      deleteContribution(db, sam, perGuestGiftId);
      deleteGuest(db, sam, kidId);

      // Per-cost-item paid status & payer feed directly into budget paid/open & settlement!
      const cashItemId = createCostItem(db, sam, {
        offerId: barnId,
        categoryId: locationCat.id,
        label: "Kaution Bar",
        type: "flat",
        amountCents: 60_000,
        isPaid: true,
        paidBy: "groom",
      });
      selectOfferInCategory(db, sam, barnId, true);
      const snapWithPaidItem = getProjectSnapshot(db, pid, "2026-12-05")!;
      expect(snapWithPaidItem.settlement.groomPaidCents).toBe(60_000);
      expect(snapWithPaidItem.settlement.debtor).toBe("bride");
      expect(snapWithPaidItem.settlement.settlementCents).toBe(30_000);
      deleteCostItem(db, sam, cashItemId);

      deletePayment(db, sam, balanceId);
      deleteOffer(db, sam, barnId);
      deleteGuest(db, sam, annaId);
      deleteHousehold(db, sam, hh.id);
      deleteProject(db, sam, copyId);
      expect(listProjects(db, true)).toHaveLength(1);
    } finally {
      sqlite.close();
    }
  });

  it("creates SQLite backups via VACUUM INTO and prunes older than 14 files", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "wp-backup-"));
    const dbPath = path.join(tmpDir, "wedding.db");
    const backupDir = path.join(tmpDir, "backups");
    const { sqlite } = openDatabase(dbPath);
    try {
      for (let day = 1; day <= 16; day++) {
        const stamp = `2026-12-${String(day).padStart(2, "0")}`;
        runDatabaseBackup(sqlite, backupDir, stamp, 14);
      }
      const files = fs.readdirSync(backupDir).sort();
      expect(files).toHaveLength(14);
      expect(files[0]).toBe("wedding-2026-12-03.db");
      expect(files.at(-1)).toBe("wedding-2026-12-16.db");
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
