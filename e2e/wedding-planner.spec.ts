import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR ?? "";

function shotPath(name: string): string | null {
  if (!SCREENSHOT_DIR) return null;
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  return path.join(SCREENSHOT_DIR, name);
}

/** Asserts zero horizontal viewport overflow and iOS-safe >=16px form inputs on mobile. */
async function assertMobileViewportClean(page: Page, viewportWidth: number, routeLabel: string) {
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const tooSmallInputs: string[] = [];
    const controls = document.querySelectorAll<HTMLElement>("input, select, textarea");
    for (const el of controls) {
      if (el instanceof HTMLInputElement && (el.type === "hidden" || el.type === "checkbox" || el.type === "file")) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const fontSize = parseFloat(window.getComputedStyle(el).fontSize);
      if (fontSize < 16) {
        tooSmallInputs.push(`${el.tagName.toLowerCase()}[name="${el.getAttribute("name") ?? ""}"]:${fontSize}px`);
      }
    }
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      tooSmallInputs,
    };
  });

  expect(
    metrics.scrollWidth,
    `Horizontal overflow on ${routeLabel} at ${viewportWidth}px (${metrics.scrollWidth} > ${metrics.clientWidth})`,
  ).toBeLessThanOrEqual(metrics.clientWidth);

  expect(
    metrics.tooSmallInputs,
    `Inputs < 16px trigger iOS auto-zoom on ${routeLabel} at ${viewportWidth}px`,
  ).toEqual([]);
}

test("full wedding planning flow, drag-and-drop, info popovers & mobile viewports", async ({
  page,
}) => {
  // 1. First-run setup redirects from / to /setup
  await page.goto("/");
  await expect(page).toHaveURL(/\/setup/);
  await page.fill('input[name="displayName"]', "Sam");
  await page.fill('input[name="username"]', "sam");
  await page.fill('input[name="password"]', "wedding2027");
  await page.click('button[type="submit"]');

  // 2. Lands on /projects with New Project sheet open
  await expect(page).toHaveURL(/\/projects/);
  await page.fill('input[name="name"]', "Unsere Sommerhochzeit");
  await page.fill('input[name="partner1"]', "Sam");
  await page.fill('input[name="partner2"]', "Robin");
  await page.fill('input[name="weddingDate"]', "2027-07-17");
  await page.fill('input[name="venueCity"]', "Starnberg");
  await page.fill('input[name="totalBudget"]', "28000");
  await page.click('button[type="submit"]:has-text("Anlegen")');

  // 3. Project dashboard
  await expect(page).toHaveURL(/\/p\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { name: "Sam & Robin" })).toBeVisible();
  const projectUrl = page.url();
  await expect(page.getByText("Budget & Kosten")).toBeVisible();

  // 4. Guest list first: add Bride & Groom side guests, test side breakdown & cross-group drag-and-drop
  await page.click('a:has-text("Gäste")');
  await expect(page).toHaveURL(/\/guests$/);
  await page.locator('button:has-text("Gast hinzufügen")').first().click();
  await page.fill('input[name="firstName"]', "Anna");
  await page.fill('input[name="lastName"]', "Müller");
  await page.selectOption('select[data-combo="groupName"]', "Familie Sam");
  await page.selectOption('select[data-combo="groupName"]', "__new__");
  await page.fill('input[data-combo-input="groupName"]', "Kommilitonen");
  await page.selectOption('select[name="side"]', "bride");
  await page.selectOption('select[name="rsvp"]', "yes");
  await page.selectOption('select[name="meal"]', "vegetarian");
  await page.selectOption('select[data-combo="householdName"]', "__new__");
  await page.fill('input[data-combo-input="householdName"]', "Familie Müller");
  await page.check('input[name="glutenFree"]');
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.getByText("Anna Müller")).toBeVisible();
  await expect(page.locator(".sheet-content")).toBeHidden();

  // Add second guest on Groom's side (RSVP = pending) in preconfigured group "Familie Sam"
  await page.locator('button:has-text("Gast hinzufügen")').first().click();
  await page.fill('input[name="firstName"]', "Ben");
  await page.fill('input[name="lastName"]', "Weber");
  await page.selectOption('select[data-combo="groupName"]', "Familie Sam");
  await page.selectOption('select[name="side"]', "groom");
  await page.selectOption('select[name="rsvp"]', "pending");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.getByText("Ben Weber")).toBeVisible();
  await expect(page.locator(".sheet-content")).toBeHidden();

  // Verify Bride vs. Groom side breakdown pills & quick side filter
  await expect(page.getByTestId("side-pill-bride")).toContainText("Braut-Seite: 1");
  await expect(page.getByTestId("side-pill-groom")).toContainText("Bräutigam-Seite: 1");
  await page.getByTestId("side-pill-bride").click();
  await expect(page.getByText("Anna Müller")).toBeVisible();
  await expect(page.getByText("Ben Weber")).toHaveCount(0);
  await page.getByTestId("side-pill-bride").click();
  await expect(page.getByText("Ben Weber")).toBeVisible();

  await page.click('button:has-text("Nach Gruppe")');
  const guestHandles = page.getByRole("button", {
    name: "Am Griff ziehen, um die Reihenfolge anzupassen",
  });
  const benHandle = await guestHandles.nth(0).boundingBox();
  const annaHandle = await guestHandles.nth(1).boundingBox();
  if (benHandle && annaHandle) {
    await page.mouse.move(
      annaHandle.x + annaHandle.width / 2,
      annaHandle.y + annaHandle.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      benHandle.x + benHandle.width / 2,
      benHandle.y + benHandle.height / 2,
      { steps: 10 },
    );
    await page.mouse.up();
  }
  const familieSection = page.locator("section", { hasText: "Familie Sam" });
  await expect(familieSection.getByText("Ben Weber")).toBeVisible();
  await expect(familieSection.getByText("Anna Müller")).toBeVisible();

  const guestsShot = shotPath("guests-desktop.png");
  if (guestsShot) {
    await expect(page.locator(".sheet-content")).toBeHidden();
    await page.waitForTimeout(250);
    await page.screenshot({ path: guestsShot, fullPage: true });
  }

  // 5. Navigate to Costs -> Location-centric hub
  await page.click('a:has-text("Kosten")');
  await expect(page).toHaveURL(/\/costs$/);
  await expect(page.getByTestId("costs-tab-expenses")).toBeVisible();

  // Location 1: Schloss Seeblick
  await page.locator('button:has-text("Location hinzufügen")').first().click();
  await page.fill('input[name="vendorName"]', "Schloss Seeblick");
  await page.selectOption('select[name="status"]', "visited");
  await page.selectOption('select[name="rating"]', "5");
  await page.check('input[name="isSelected"]');
  await page.click('button[type="submit"]:has-text("Anlegen")');

  await expect(page).toHaveURL(/\/offers\//);
  const firstOfferUrl = page.url();

  await page.click('button:has-text("Position hinzufügen")');
  await page.fill('input[name="label"]', "Saalmiete exklusiv");
  await page.fill('input[name="amount"]', "3500");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.getByText("Saalmiete exklusiv")).toBeVisible();

  await page.click('button:has-text("Position hinzufügen")');
  await page.fill('input[name="label"]', "Menü & Getränke");
  await page.selectOption('select[name="type"]', "per_person");
  await page.selectOption('select[name="categoryId"]', { label: "Catering & Essen" });
  await page.fill('input[name="amount"]', "115");
  await page.click('button:has-text("Kinder 50 %, Babys 0 €")');
  // Live preview shows exact calculation from Guest List before saving (2 adults * 115 € = 230,00 €)
  await expect(page.getByTestId("live-item-preview")).toContainText("230,00");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.getByText("Menü & Getränke")).toBeVisible();

  // Add TWO sequential "Nur Erwachsene" items to prove zero state leakage across form opens!
  await page.click('button:has-text("Position hinzufügen")');
  await page.fill('input[name="label"]', "Sektempfang");
  await page.selectOption('select[name="type"]', "per_person");
  await page.selectOption('select[name="categoryId"]', { label: "Getränke" });
  await page.fill('input[name="amount"]', "8,50");
  await page.click('button:has-text("Nur Erwachsene")');
  await expect(page.getByTestId("live-item-preview")).toContainText("17,00");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();
  await expect(page.getByRole("main").getByText("Sektempfang")).toBeVisible();
  await expect(page.getByRole("main").getByText(/Erwachsener: 2 × 8,50/)).toBeVisible();

  await page.click('button:has-text("Position hinzufügen")');
  await expect(page.locator('input[name="amount"]')).toHaveValue("");
  await page.fill('input[name="label"]', "Longdrinks ab 21 Uhr");
  await page.selectOption('select[name="type"]', "per_person");
  await page.selectOption('select[name="categoryId"]', { label: "Getränke" });
  await page.fill('input[name="amount"]', "17,50");
  await page.click('button:has-text("Nur Erwachsene")');
  await expect(page.getByTestId("live-item-preview")).toContainText("35,00");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();
  await expect(page.getByRole("main").getByText("Longdrinks ab 21 Uhr")).toBeVisible();
  await expect(page.getByRole("main").getByText(/Erwachsener: 2 × 17,50/)).toBeVisible();

  // Test live RSVP calculation mode switch via Project Settings ("Nur Zugesagt" vs "Erwartet")
  await page.goto(`${projectUrl}/settings`);
  await page.selectOption('select[name="headcountMode"]', "confirmed_only");
  await page.locator('form button[type="submit"]:has-text("Speichern")').first().click();
  await page.waitForTimeout(300);
  await page.goto(firstOfferUrl);
  await expect(page.getByText("Pro Gast (1 Pers.)")).toBeVisible();
  await expect(page.getByRole("main").getByText(/Erwachsener: 1 × 8,50/)).toBeVisible();

  await page.goto(`${projectUrl}/settings`);
  await page.selectOption('select[name="headcountMode"]', "guest_list");
  await page.locator('form button[type="submit"]:has-text("Speichern")').first().click();
  await page.waitForTimeout(300);
  await page.goto(firstOfferUrl);
  await expect(page.getByText("Pro Gast (2 Pers.)")).toBeVisible();
  await expect(page.getByRole("main").getByText(/Erwachsener: 2 × 8,50/)).toBeVisible();

  // Test per-cost-item Paid Status + Payer Popover right on an item row!
  await page.locator('[data-testid^="item-paid-pill-"]').first().click();
  await page.locator('[data-testid^="item-pay-"][data-testid$="-bride"]').first().click();
  await expect(page.locator('[data-testid^="item-paid-pill-"]').first()).toContainText("Sam");
  await page.locator('[data-testid^="item-paid-pill-"]').first().click();
  await page.locator('[data-testid^="item-pay-"][data-testid$="-open"]').first().click();
  await expect(page.locator('[data-testid^="item-paid-pill-"]').first()).toContainText("Offen");

  // Add included (€0) sound system via quick preset
  await page.click('button:has-text("Position hinzufügen")');
  await page.click('button:has-text("+ Musikanlage & Technik")');
  await page.locator('label:has-text("Inklusive (ohne Aufpreis / 0 €)") input').check();
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.getByText("Musikanlage & Technik")).toBeVisible();

  const offerShot = shotPath("offer-calculator-desktop.png");
  if (offerShot) {
    await expect(page.locator(".sheet-content")).toBeHidden();
    await page.waitForTimeout(250);
    await page.screenshot({ path: offerShot, fullPage: true });
  }

  // Back to Costs hub and add Location 2: Gutshof Sonnental
  await page.click('a:has-text("Kosten & Locations")');
  await expect(page).toHaveURL(/\/costs$/);
  await page.locator('button:has-text("Location hinzufügen")').first().click();
  await page.fill('input[name="vendorName"]', "Gutshof Sonnental");
  await page.selectOption('select[name="status"]', "quoted");
  await page.selectOption('select[name="rating"]', "4");
  await page.click('button[type="submit"]:has-text("Anlegen")');

  await page.click('button:has-text("Position hinzufügen")');
  await page.fill('input[name="label"]', "Scheunenmiete");
  await page.fill('input[name="amount"]', "2400");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();

  await page.click('button:has-text("Position hinzufügen")');
  await page.fill('input[name="label"]', "Hof-Buffet");
  await page.selectOption('select[name="type"]', "per_person");
  await page.selectOption('select[name="categoryId"]', { label: "Catering & Essen" });
  await page.fill('input[name="amount"]', "95");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();

  // Add external Decor cost specifically to Gutshof Sonnental!
  await page.click('button:has-text("Externe Kosten hinzufügen")');
  await page.fill('input[name="label"]', "Deko & Traubogen extern");
  await page.fill('input[name="vendorOrigin"]', "Deko-Verleih");
  await page.selectOption('select[name="categoryId"]', { label: "Floristik & Deko" });
  await page.fill('input[name="amount"]', "850");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();
  await expect(page.getByText("+ Externe Kosten: 850,00 €")).toBeVisible();

  // Verify Location Cost Breakdown Exports (.xlsx and .txt) on Gutshof Sonnental!
  await page.getByTestId("offer-export-trigger").click();
  const xlsxHref = await page.getByTestId("export-xlsx-link").getAttribute("href");
  const txtHref = await page.getByTestId("export-txt-link").getAttribute("href");
  expect(xlsxHref).toContain("/export.xlsx");
  expect(txtHref).toContain("/export.txt");

  const xlsxRes = await page.request.get(xlsxHref!);
  expect(xlsxRes.status()).toBe(200);
  expect(xlsxRes.headers()["content-type"]).toContain("spreadsheetml.sheet");
  const xlsxBody = await xlsxRes.body();
  expect(xlsxBody[0]).toBe(0x50); // 'P'
  expect(xlsxBody[1]).toBe(0x4b); // 'K'

  const txtRes = await page.request.get(txtHref!);
  expect(txtRes.status()).toBe(200);
  const txtBody = await txtRes.text();
  expect(txtBody).toContain("KOSTENAUFSTELLUNG LOCATION: GUTSHOF SONNENTAL");
  expect(txtBody).toContain("Scheunenmiete");
  expect(txtBody).toContain("Deko & Traubogen extern");
  expect(txtBody).toContain("GESAMTPAKET LOCATION");
  // Default export strictly excludes non-cost metadata (rating 4/5, status)
  expect(txtBody).not.toContain("Bewertung");
  expect(txtBody).not.toContain("4/5");

  // Opt-in toggle includes extra details (?details=1)
  await page.getByTestId("export-include-details").check();
  const detailedTxtHref = await page.getByTestId("export-txt-link").getAttribute("href");
  expect(detailedTxtHref).toContain("?details=1");
  const detailedTxt = await (await page.request.get(detailedTxtHref!)).text();
  expect(detailedTxt).toContain("Bewertung: 4/5");

  // Simulate iOS HTTP LAN context (where navigator.clipboard is undefined) and verify synchronous Copy!
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
  });
  await page.getByTestId("export-copy-txt").click();
  await expect(page.getByTestId("export-copy-txt")).toContainText("Kopiert!");
  await page.keyboard.press("Escape");

  // Verify Catering & Essen category page automatically displays items entered inside Locations!
  await page.click('a:has-text("Kosten & Locations")');
  await page.click('a:has-text("Catering & Essen")');
  const categoryUrl = page.url();
  await expect(page.getByText("Aus euren Locations (Catering & Essen)")).toBeVisible();
  await expect(page.getByText("Menü & Getränke")).toBeVisible();
  await expect(page.getByText("Hof-Buffet")).toBeVisible();

  // Also grab Location category URL for mobile viewport check
  await page.click('a:has-text("Kosten & Locations")');
  const locationCategoryLink = await page
    .locator('a[href*="/costs/"]', { hasText: "Location" })
    .first()
    .getAttribute("href");
  const locCatUrl = locationCategoryLink ?? categoryUrl;

  // 6. Compare both venues side by side directly from Costs hub (includes Gutshof's external Decor!)
  await page.click('a:has-text("Locations vergleichen")');
  await expect(page).toHaveURL(/\/costs\/compare/);
  const compareUrl = page.url();
  const compareTable = page.locator("table");
  await expect(compareTable.getByText("Schloss Seeblick")).toBeVisible();
  await expect(compareTable.getByText("Gutshof Sonnental")).toBeVisible();
  await expect(
    compareTable.getByText(/Extern \(Deko-Verleih\): Deko & Traubogen extern/),
  ).toBeVisible();
  await expect(compareTable.getByText("Günstigstes")).toBeVisible();
  await expect(compareTable.getByText("Nicht enthalten").first()).toBeVisible();

  const compareShot = shotPath("comparison-desktop.png");
  if (compareShot) await page.screenshot({ path: compareShot, fullPage: true });

  // 6b. Flat financial contributions (Gifts & Family Support) subtract from net planned costs
  await page.goto(`${projectUrl}/costs`);
  await page.getByTestId("costs-tab-contributions").click();
  await page.getByTestId("add-contribution-btn").click();
  await page.click('button:has-text("+ Zuschuss Eltern Braut")');
  await page.fill('input[name="amount"]', "1500");
  await page.check('input[name="receivedNow"]');
  await page.click('.sheet-content button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();
  await expect(page.getByText("Zuschuss Eltern Braut")).toBeVisible();
  await expect(page.getByTestId("costs-tab-contributions")).toContainText("−1.500");
  await page.getByTestId("costs-tab-expenses").click();
  await expect(page.getByText("Eigenanteil")).toBeVisible();
  await expect(page.getByText(/3\.782.*− 1\.500/)).toBeVisible();

  // Verify Dashboard reflects subtracted net cost and contributions hint
  await page.goto(projectUrl);
  await expect(page.getByText("inkl. −1.500 € Zuschüsse")).toBeVisible();

  // 6c. Per-guest gift estimate (50 € p. P., adults only) tracks live guest count & mode switcher
  await page.goto(`${projectUrl}/costs?tab=contributions`);
  await page.getByTestId("add-contribution-btn").click();
  await page.getByTestId("preset-per-guest-gift").click();
  await expect(page.getByTestId("contrib-live-preview")).toContainText("2 Erwachsene × 50,00");
  await expect(page.getByTestId("contrib-live-preview")).toContainText("−100,00 €");
  await page.click('.sheet-content button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();
  await expect(page.getByText("2 Erwachsene × 50,00 €")).toBeVisible();
  await expect(page.getByTestId("costs-tab-contributions")).toContainText("−1.600");

  // Switch live headcount mode in Settings to "Nur Zugesagt" -> per-guest gift estimate drops from 100 € to 50 €!
  await page.goto(`${projectUrl}/settings`);
  await page.selectOption('select[name="headcountMode"]', "confirmed_only");
  await page.click('form button[type="submit"]:has-text("Speichern")');
  await page.waitForLoadState("networkidle");
  await page.goto(`${projectUrl}/costs?tab=contributions`);
  await expect(page.getByText("1 Erwachsene × 50,00 €")).toBeVisible();
  await expect(page.getByTestId("costs-tab-contributions")).toContainText("−1.550");
  await page.goto(`${projectUrl}/settings`);
  await page.selectOption('select[name="headcountMode"]', "guest_list");
  await page.click('form button[type="submit"]:has-text("Speichern")');
  await page.waitForLoadState("networkidle");
  await page.goto(`${projectUrl}/costs?tab=contributions`);
  await expect(page.getByText("2 Erwachsene × 50,00 €")).toBeVisible();

  // 6d. Payments & Settlement Hub: mark active offer cost items paid by Sam ("bride") and check Robin owes half
  await page.getByTestId("costs-tab-payments").click();
  await expect(page.getByTestId("settlement-headline")).toContainText("Alles ausgeglichen");
  const bridePayBtns = page.locator('[data-testid^="pay-cost_item-"][data-testid$="-bride"]');
  const itemCount = await bridePayBtns.count();
  expect(itemCount).toBeGreaterThan(0);
  for (let i = 0; i < itemCount; i++) {
    await bridePayBtns.first().click();
    await expect(bridePayBtns).toHaveCount(itemCount - i - 1);
  }
  await expect(page.getByTestId("settlement-headline")).toContainText("Robin schuldet Sam");
  await expect(page.getByTestId("paid-by-bride-total")).toContainText("3.782 €");

  // Dashboard shows the settlement summary link
  await page.goto(projectUrl);
  await expect(page.getByText(/Ausgleich: Robin → Sam/)).toBeVisible();

  // 7. Tasks: reorder via drag handle & tick off a task
  await page.click('a:has-text("Aufgaben")');
  await expect(page).toHaveURL(/\/tasks$/);
  const handles = page.getByRole("button", {
    name: "Am Griff ziehen, um die Reihenfolge anzupassen",
  });
  const firstBox = await handles.nth(0).boundingBox();
  const secondBox = await handles.nth(1).boundingBox();
  if (firstBox && secondBox) {
    await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + firstBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      secondBox.x + secondBox.width / 2,
      secondBox.y + secondBox.height + 8,
      { steps: 8 },
    );
    await page.mouse.up();
  }

  await page.locator('input[type="checkbox"]').first().click();
  await expect(page.getByTestId("toggle-done-tasks")).toContainText("Erledigt (1)");

  // Test Task Creation, Editing via tapping the task title, Search Filter & Swipe-Left-to-Delete!
  await page.click('button:has-text("Aufgabe hinzufügen")');
  await page.fill('input[name="title"]', "Probe-Deko abholen");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();
  await expect(page.getByText("Probe-Deko abholen")).toBeVisible();

  await page.getByTestId("tasks-search-input").fill("Probe-Deko");
  await expect(page.getByText("Probe-Deko abholen")).toBeVisible();

  // Tap task title to edit title & notes in Sheet
  await page.getByRole("button", { name: "Probe-Deko abholen", exact: true }).click();
  await page.fill('input[name="title"]', "Probe-Deko & Kerzen abholen");
  await page.fill('textarea[name="notes"]', "Freitag 16 Uhr");
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();
  await expect(page.getByText("Probe-Deko & Kerzen abholen")).toBeVisible();
  await expect(page.getByText("Freitag 16 Uhr")).toBeVisible();

  // Swipe left on edited task to reveal red iOS delete button, then tap it!
  const taskSwipeRow = page
    .locator('[data-swipe-row="true"]', { hasText: "Probe-Deko & Kerzen abholen" })
    .first();
  await taskSwipeRow.evaluate((el) => {
    const inner = el.lastElementChild as HTMLElement;
    const mk = (x: number) =>
      new Touch({
        identifier: 7,
        target: inner,
        clientX: x,
        clientY: 20,
        pageX: x,
        pageY: 20,
      });
    inner.dispatchEvent(new TouchEvent("touchstart", { touches: [mk(240)], bubbles: true }));
    inner.dispatchEvent(
      new TouchEvent("touchmove", { touches: [mk(140)], bubbles: true, cancelable: true }),
    );
    inner.dispatchEvent(new TouchEvent("touchend", { touches: [], bubbles: true }));
  });
  await expect(taskSwipeRow).toHaveAttribute("data-swipe-open", "true");
  await taskSwipeRow.getByTestId("swipe-delete-action").click();
  await expect(page.getByText("Probe-Deko & Kerzen abholen")).toHaveCount(0);
  await page.click('button:has-text("Filter zurücksetzen")');

  // Verify Offer Duplication ("Variante") creates an unselected clone with all cost items
  await page.goto(firstOfferUrl);
  await page.getByTestId("duplicate-offer-btn").click();
  await expect(page.getByRole("heading", { name: "Schloss Seeblick (Variante)" })).toBeVisible();
  await expect(page.getByText("Saalmiete exklusiv")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Für Budget auswählen", exact: true }),
  ).toBeVisible();

  // Verify iOS Grouped List Settings opens Edit Sheet on category tap
  await page.goto(`${projectUrl}/settings`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Fotografie/ }).click();
  await expect(page.locator(".sheet-content")).toBeVisible();
  await page.fill('input[name="budget"]', "3200");
  await page.click('.sheet-content button[type="submit"]:has-text("Speichern")');
  await expect(page.locator(".sheet-content")).toBeHidden();
  await expect(page.getByRole("button", { name: /Fotografie.*3\.200/ })).toBeVisible();

  // 8. Language switch check on Dashboard
  await page.goto(projectUrl);
  await expect(page.getByText("Anstehende Aufgaben")).toBeVisible();
  const dashShot = shotPath("dashboard-desktop.png");
  if (dashShot) await page.screenshot({ path: dashShot, fullPage: true });

  await page.getByRole("button", { name: "en", exact: true }).first().click();
  await expect(page.getByText("Upcoming Tasks")).toBeVisible();
  await page.getByRole("button", { name: "de", exact: true }).first().click();
  await expect(page.getByText("Anstehende Aufgaben")).toBeVisible();

  // 9. Multi-device mobile viewport verification (iPhone SE, iPhone mini, iPhone 16, Pixel/Galaxy)
  const mobileFormats = [
    { name: "iPhone SE", width: 320, height: 568 },
    { name: "iPhone mini", width: 375, height: 812 },
    { name: "iPhone 16", width: 393, height: 852 },
    { name: "Android Pixel/Galaxy", width: 412, height: 915 },
  ];

  const routesToVerify = [
    { label: "Dashboard", url: projectUrl },
    { label: "Costs", url: `${projectUrl}/costs` },
    { label: "Location Category", url: locCatUrl },
    { label: "Catering Category", url: categoryUrl },
    { label: "Offer Calculator", url: firstOfferUrl },
    { label: "Comparison", url: compareUrl },
    { label: "Guests", url: `${projectUrl}/guests` },
    { label: "Tasks", url: `${projectUrl}/tasks` },
    { label: "Project Settings", url: `${projectUrl}/settings` },
    { label: "Account Settings", url: "/settings" },
  ];

  for (const device of mobileFormats) {
    await page.setViewportSize({ width: device.width, height: device.height });
    for (const route of routesToVerify) {
      await page.goto(route.url);
      await assertMobileViewportClean(page, device.width, `${device.name}:${route.label}`);
    }

    // Verify per-item Paid popover stays strictly within viewport bounds on narrow mobile screens
    await page.goto(firstOfferUrl);
    await page.locator('[data-testid^="item-paid-pill-"]').first().click();
    const popBox = await page.locator(".popover-content").first().boundingBox();
    expect(popBox).not.toBeNull();
    if (popBox) {
      expect(popBox.x).toBeGreaterThanOrEqual(0);
      expect(popBox.x + popBox.width).toBeLessThanOrEqual(device.width);
    }
  }

  // 10. Dynamic Light & Dark Mode App Icons (metadata links, live matchMedia sync, <picture> brand icon & PWA manifest)
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(projectUrl);
  await expect(
    page.locator('head link[rel="icon"][media="(prefers-color-scheme: light)"]').first(),
  ).toHaveAttribute("href", /favicon-light|icon-light/);
  await expect(
    page.locator('head link[rel="icon"][media="(prefers-color-scheme: dark)"]').first(),
  ).toHaveAttribute("href", /favicon-dark|icon-dark/);
  await expect(page.locator('head link[data-dynamic-icon="favicon"]')).toHaveAttribute(
    "href",
    "/favicon-light-64.png",
  );
  await expect(page.locator('head link[data-dynamic-icon="apple"]')).toHaveAttribute(
    "href",
    "/apple-touch-icon-light.png",
  );
  await expect
    .poll(() =>
      page
        .getByTestId("app-brand-icon")
        .first()
        .locator("img")
        .evaluate((el: HTMLImageElement) => el.currentSrc),
    )
    .toContain("/icon-light-192.png");

  // Toggle OS preference to Dark Mode live without page reload
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator('head link[data-dynamic-icon="favicon"]')).toHaveAttribute(
    "href",
    "/favicon-dark-64.png",
  );
  await expect(page.locator('head link[data-dynamic-icon="apple"]')).toHaveAttribute(
    "href",
    "/apple-touch-icon-dark.png",
  );
  await expect
    .poll(() =>
      page
        .getByTestId("app-brand-icon")
        .first()
        .locator("img")
        .evaluate((el: HTMLImageElement) => el.currentSrc),
    )
    .toContain("/icon-dark-192.png");

  // Verify manifest & icon assets respond 200 OK
  const manifestRes = await page.request.get("/manifest.webmanifest");
  expect(manifestRes.status()).toBe(200);
  const manifestJson = await manifestRes.json();
  expect(manifestJson.icons.map((i: { src: string }) => i.src)).toEqual(
    expect.arrayContaining(["/icon.svg", "/icon-light-512.png", "/icon-dark-512.png"]),
  );
  for (const assetPath of [
    "/icon.svg",
    "/apple-touch-icon-light.png",
    "/apple-touch-icon-dark.png",
    "/favicon-light-64.png",
    "/favicon-dark-64.png",
  ]) {
    const assetRes = await page.request.get(assetPath);
    expect(assetRes.status()).toBe(200);
  }
  await page.emulateMedia({ colorScheme: "light" });

  // 11. Mobile PWA Pull-to-Refresh touch gesture at top of page
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(projectUrl);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    const makeTouch = (y: number) =>
      new Touch({
        identifier: 1,
        target: document.body,
        clientX: 196,
        clientY: y,
        pageX: 196,
        pageY: y,
      });
    document.body.dispatchEvent(
      new TouchEvent("touchstart", { touches: [makeTouch(120)], bubbles: true }),
    );
    document.body.dispatchEvent(
      new TouchEvent("touchmove", {
        touches: [makeTouch(280)],
        bubbles: true,
        cancelable: true,
      }),
    );
    document.body.dispatchEvent(
      new TouchEvent("touchend", { touches: [], bubbles: true }),
    );
  });
  await expect(page.getByTestId("pull-to-refresh")).toHaveAttribute("data-refreshing", "true");
  await expect(page.getByTestId("pull-to-refresh")).toHaveAttribute("data-refreshing", "false", {
    timeout: 3000,
  });

  const mobileShot = shotPath("dashboard-mobile.png");
  if (mobileShot) {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto(projectUrl);
    await page.waitForTimeout(300);
    await page.screenshot({ path: mobileShot });
  }
});
