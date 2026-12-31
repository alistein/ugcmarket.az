import { expect, type Page, test } from "@playwright/test";

/**
 * "Əməkdaşlıqlar" on the creator's page is never missing for its owner (2026-12-30: a creator without a
 * brand couldn't find it). LOCKED like portfolio-rules.spec.ts. The rules are unit-tested in src/lib/portfolio-folders.test.ts; this is the way
 * through the screens. Runs on the sample portfolio, no account needed.
 */
test.use({ viewport: { width: 390, height: 844 } });

const BRANDS = "Əməkdaşlıq etdiyi brendlər";
const open = (page: Page, query: string) => page.goto(`/az/ui-kit/portfolio?${query}`);
const placeholder = (page: Page) => page.getByRole("button", { name: /^Əməkdaşlıqlar/ });
const card = (page: Page) => page.getByRole("link", { name: /Əməkdaşlıqlar/ });

test("the placeholder adds a brand and becomes the folder", async ({ page }) => {
  await open(page, "page=owner&data=nobrands");
  await expect(placeholder(page)).toBeVisible();
  await expect(card(page)).toHaveCount(0);

  await placeholder(page).click();
  const sheet = page.getByRole("dialog");
  await sheet.locator('input[inputmode="url"]').fill("https://www.instagram.com/kenvue/");
  await sheet.locator('[data-slot="sheet-footer"] button').click();
  await expect(sheet).toBeHidden();

  // A brand without a video: the placeholder now asks for its videos.
  await expect(placeholder(page)).toContainText("Video seçin");
  await placeholder(page).click();
  await sheet.locator("button[aria-pressed]").first().click();
  await sheet.locator('[data-slot="sheet-footer"] button').click();
  await expect(sheet).toBeHidden();
  await expect(card(page)).toBeVisible();
  await expect(placeholder(page)).toHaveCount(0);
});

test("a creator without any video sees it too", async ({ page }) => {
  await open(page, "page=owner&data=empty");
  await expect(placeholder(page)).toBeVisible();
});

test("the brands section is there without a brand, and its '+' adds one", async ({ page }) => {
  await open(page, "page=owner&data=empty");
  const brands = page.locator("section", { has: page.getByRole("heading", { name: BRANDS }) });
  await brands.getByRole("button", { name: "Brend əlavə et" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.locator('input[inputmode="url"]').fill("https://www.instagram.com/kenvue/");
  await sheet.locator('[data-slot="sheet-footer"] button').click();
  await expect(sheet).toBeHidden();
  await expect(brands.getByRole("button", { name: "kenvue" })).toBeVisible();
});

test("its empty page says what to do", async ({ page }) => {
  await open(page, "page=owner-folder&data=nobrands&folder=emekdasliqlar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Əməkdaşlıqlar");
  await page.getByRole("main").getByRole("button", { name: "Brend əlavə et" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("brands don't see it empty, and see it with videos", async ({ page }) => {
  for (const query of ["page=public&data=nobrands", "page=owner&data=nobrands&view=public"]) {
    await open(page, query);
    await expect(page.locator("#videos-title")).toBeVisible();
    await expect(page.getByText("Əməkdaşlıqlar")).toHaveCount(0);
    await expect(page.getByText(BRANDS)).toHaveCount(0);
  }
  await open(page, "page=public&data=demo");
  await expect(card(page)).toBeVisible();
});
