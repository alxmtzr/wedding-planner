import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR ?? "";

function shotPath(name: string): string | null {
  if (!SCREENSHOT_DIR) return null;
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  return path.join(SCREENSHOT_DIR, name);
}

test("full wedding planning flow (desktop + mobile)", async ({ page }) => {
  const e2eDb = "/tmp/wp-playwright-e2e.db";
  if (fs.existsSync(e2eDb)) {
    // Server already opened it; only cleaned prior to run.
  }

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

  // 4. Navigate to Costs -> Location -> add two offers
  await page.click('a:has-text("Kosten")');
  await expect(page).toHaveURL(/\/costs$/);
  await page.click('a:has-text("Location")');

  // Offer 1: Schloss Seeblick
  await page.click('button:has-text("Angebot hinzufügen")');
  await page.fill('input[name="vendorName"]', "Schloss Seeblick");
  await page.selectOption('select[name="status"]', "visited");
  await page.selectOption('select[name="rating"]', "5");
  await page.check('input[name="isSelected"]');
  await page.click('button[type="submit"]:has-text("Anlegen")');

  await expect(page).toHaveURL(/\/offers\//);
  // Add flat rental + per-person catering item + optional photobooth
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
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.getByText("Menü & Getränke")).toBeVisible();

  const offerShot = shotPath("offer-calculator-desktop.png");
  if (offerShot) await page.screenshot({ path: offerShot, fullPage: true });

  // Back to Location category and add Offer 2: Gutshof Sonnental
  await page.click('a:has-text("Location")');
  await page.click('button:has-text("Angebot hinzufügen")');
  await page.fill('input[name="vendorName"]', "Gutshof Sonnental");
  await page.selectOption('select[name="status"]', "quoted");
  await page.selectOption('select[name="rating"]', "4");
  await page.click('button[type="submit"]:has-text("Anlegen")');

  await page.click('button:has-text("Position hinzufügen")');
  await page.fill('input[name="label"]', "Scheunenmiete");
  await page.fill('input[name="amount"]', "2400");
  await page.click('button[type="submit"]:has-text("Speichern")');

  await page.click('button:has-text("Position hinzufügen")');
  await page.fill('input[name="label"]', "Hof-Buffet");
  await page.selectOption('select[name="type"]', "per_person");
  await page.selectOption('select[name="categoryId"]', { label: "Catering & Essen" });
  await page.fill('input[name="amount"]', "95");
  await page.click('button[type="submit"]:has-text("Speichern")');

  // 5. Compare both venues side by side
  await page.click('a:has-text("Location")');
  await page.click('a:has-text("Angebote vergleichen")');
  await expect(page).toHaveURL(/\/costs\/compare/);
  await expect(page.getByText("Schloss Seeblick")).toBeVisible();
  await expect(page.getByText("Gutshof Sonnental")).toBeVisible();
  await expect(page.getByText("Günstigstes")).toBeVisible();

  const compareShot = shotPath("comparison-desktop.png");
  if (compareShot) await page.screenshot({ path: compareShot, fullPage: true });

  // 6. Guest list: add a guest
  await page.click('a:has-text("Gäste")');
  await expect(page).toHaveURL(/\/guests$/);
  await page.click('button:has-text("Gast hinzufügen")');
  await page.fill('input[name="firstName"]', "Anna");
  await page.fill('input[name="lastName"]', "Müller");
  await page.selectOption('select[name="rsvp"]', "yes");
  await page.selectOption('select[name="meal"]', "vegetarian");
  await page.fill('input[name="householdName"]', "Familie Müller");
  await page.check('input[name="glutenFree"]');
  await page.click('button[type="submit"]:has-text("Speichern")');
  await expect(page.getByText("Anna Müller")).toBeVisible();

  const guestsShot = shotPath("guests-desktop.png");
  if (guestsShot) await page.screenshot({ path: guestsShot, fullPage: true });

  // 7. Tasks: tick off a task and verify it moves to the Completed section
  await page.click('a:has-text("Aufgaben")');
  await expect(page).toHaveURL(/\/tasks$/);
  await page.locator('input[type="checkbox"]').first().click();
  await expect(page.getByText("Erledigt (1)")).toBeVisible();

  // 8. Dashboard check + English language toggle + mobile viewport check
  await page.goto(projectUrl);
  await expect(page.getByText("Letzte Änderungen")).toBeVisible();

  const dashShot = shotPath("dashboard-desktop.png");
  if (dashShot) await page.screenshot({ path: dashShot, fullPage: true });

  // Switch to English and back to German
  await page.getByRole("button", { name: "en", exact: true }).first().click();
  await expect(page.getByText("Recent Changes")).toBeVisible();
  await page.getByRole("button", { name: "de", exact: true }).first().click();
  await expect(page.getByText("Letzte Änderungen")).toBeVisible();

  // Mobile iPhone viewport check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(projectUrl);
  await expect(page.getByRole("heading", { name: "Sam & Robin" })).toBeVisible();
  const mobileShot = shotPath("dashboard-mobile.png");
  if (mobileShot) await page.screenshot({ path: mobileShot });
});
