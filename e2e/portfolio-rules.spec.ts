import { expect, type Locator, type Page, test } from "@playwright/test";

/**
 * The business decisions of the creator's page (/@handle), one test each, on both sides: what a brand or a
 * visitor sees, and what the creator sees. "D17" is the decision's number in docs/specs/creator-portfolio.md.
 * LOCKED: a failing test means the change broke a decision, so fix the change. A test is edited or removed only
 * when the founder says so (AGENTS.md "Business decisions are tests").
 *
 * Runs on the sample portfolio (/ui-kit/portfolio), no account and no database: `pnpm test:ui`. GitHub runs it on
 * every push. The empty "Əməkdaşlıqlar" and brands row have their own file, portfolio-collabs.spec.ts.
 */
const PHONE = { width: 390, height: 844 };
const COMPUTER = { width: 1366, height: 640 };
test.use({ viewport: PHONE });

/** Who looks: a visitor (a brand gets the same page), the creator, or the creator with "Brend kimi bax". */
const AS = { visitor: "page=public", owner: "page=owner", ownerAsBrand: "page=owner&view=public" };

async function open(page: Page, who: string, data = "demo", more = "") {
  await page.goto(`/az/ui-kit/portfolio?${who}&data=${data}${more}`);
  // Not by its role: behind an open video window the page is hidden from assistive technology.
  await expect(page.locator("h1")).toBeVisible();
}
const section = (page: Page, name: string | RegExp) =>
  page.locator("section", { has: page.getByRole("heading", { level: 2, name }) });
const brands = (page: Page) => section(page, /^Əməkdaşlıq etdiyi brendlər/);
const folders = (page: Page) => section(page, /^Portfoliolar/);
const videos = (page: Page) => page.locator("section[aria-labelledby=videos-title]");
const tiles = (within: Locator) => within.locator("button[aria-haspopup=dialog]");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const contact = (page: Page) => page.getByRole("main").getByText("Əlaqə saxla", { exact: true });

test.describe("what a brand sees", () => {
  for (const [who, query] of [
    ["a visitor", AS.visitor],
    ["the creator looking as a brand", AS.ownerAsBrand],
  ] as const)
    test(`${who}: nothing to edit, contact alone (D17)`, async ({ page }) => {
      await open(page, query);
      await expect(contact(page)).toBeVisible();
      const main = page.getByRole("main");
      for (const name of [/əlavə et/, /Yeni portfolio/, /^Seçimlər/, /Redaktə et/, /Paylaş/])
        await expect(main.getByRole("button", { name })).toHaveCount(0);
      await expect(main.getByText("Profilinizi gücləndirin")).toHaveCount(0);
    });

  for (const data of ["demo", "nobrands", "few", "old", "worst"])
    test(`"Brend kimi bax" is exactly the public page: ${data}`, async ({ page }) => {
      const text = async (who: string) => {
        await open(page, who, data);
        // Initials stand in for a picture until it has loaded.
        await page.addStyleTag({ content: "[data-slot=avatar-fallback] { display: none !important }" });
        return page.getByRole("main").innerText();
      };
      const visitor = await text(AS.visitor);
      expect(visitor.length).toBeGreaterThan(50);
      expect(await text(AS.ownerAsBrand)).toBe(visitor);
    });

  test("a visitor signs up as a brand and comes back to the page (D1)", async ({ page }) => {
    await open(page, AS.visitor);
    const href = await contact(page).getAttribute("href");
    const url = new URL(href!, "http://x");
    expect(url.pathname).toMatch(/\/signup$/);
    expect(url.searchParams.get("role")).toBe("brand");
    expect(url.searchParams.get("next")).toBe("/az/@aysel");
  });

  test("a brand without a video and an empty folder are the creator's alone (D11)", async ({ page }) => {
    await open(page, AS.owner);
    await expect(brands(page).getByRole("button", { name: "Yeni Brend" })).toBeVisible();
    await open(page, AS.visitor);
    await expect(brands(page).getByRole("button", { name: "Ashrafi" })).toBeVisible();
    await expect(brands(page).getByRole("button", { name: "Yeni Brend" })).toHaveCount(0);

    // "Şəxsi" is empty in this sample.
    await open(page, AS.owner, "old");
    await expect(folders(page).getByText("Şəxsi")).toBeVisible();
    await open(page, AS.visitor, "old");
    await expect(folders(page).getByText("Brendlər", { exact: true })).toBeVisible();
    await expect(folders(page).getByText("Şəxsi")).toHaveCount(0);
  });

  test("a brand's logo shows the videos made for it", async ({ page }) => {
    await open(page, AS.visitor);
    await expect(tiles(videos(page))).toHaveCount(12);
    await brands(page).getByRole("button", { name: "Ashrafi" }).click();
    await expect(videos(page).getByRole("heading")).toHaveText(/^Ashrafi üçün videolar/);
    await expect(tiles(videos(page))).toHaveCount(2);
    await brands(page).getByRole("button", { name: "Ashrafi" }).click();
    await expect(tiles(videos(page))).toHaveCount(12);
  });

  test("terms are for brands, not on the creator's own page (D21)", async ({ page }) => {
    const terms = page.getByRole("heading", { name: "Çəkiliş və şərtlər" });
    await open(page, AS.visitor);
    await expect(terms).toBeVisible();
    await open(page, AS.owner);
    await expect(terms).toHaveCount(0);
  });

  test("the check mark means approved (D26)", async ({ page }) => {
    const check = page.getByRole("heading", { level: 1 }).getByRole("img");
    await open(page, AS.visitor);
    await expect(check).toBeVisible();
    await open(page, AS.visitor, "few");
    await expect(check).toHaveCount(0);
  });
});

test.describe("numbers", () => {
  test("a video on a brand's page shows its views and is in no total (D34)", async ({ page }) => {
    await open(page, AS.visitor);
    const stats = section(page, "Statistika").filter({ visible: true });
    // 12 videos have 723,7K views; the 54K one is on the brand's page.
    await expect(stats).toContainText("670K");
    await expect(stats).toContainText("Rəqəmlər 11 videoya aiddir");
    await expect(tiles(videos(page)).filter({ hasText: "54K" })).toHaveCount(1);
  });

  test("the statistics don't say how many videos there are (D24)", async ({ page }) => {
    await open(page, AS.visitor);
    await expect(section(page, "Statistika").filter({ visible: true }).locator("dt")).toHaveText([
      "ümumi baxış",
      "orta baxış",
      "ən çox baxılan",
    ]);
  });

  test("a tile has views and likes, its name is in the window (D4)", async ({ page }) => {
    await open(page, AS.visitor);
    const name = "Yeni ev kolleksiyası: kreslolar evdə necə görünür";
    const first = tiles(videos(page)).first();
    await expect(first).toHaveText("312K13,4K");
    await first.click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByRole("heading", { name })).toBeVisible();
    await expect(sheet.getByText("Ashrafi üçün çəkilib")).toBeVisible();
    // D13: Instagram opens from here, there is no such button on the profile.
    await expect(sheet.getByText("Instagram-da aç")).toBeVisible();
    // Only the creator edits.
    await expect(sheet.getByRole("button", { name: "Redaktə et" })).toHaveCount(0);
  });

  test("someone else's video has no numbers", async ({ page }) => {
    await open(page, AS.visitor, "worst", "&video=10000000-0000-4000-8000-000000000006");
    const sheet = page.getByRole("dialog");
    await expect(sheet).toContainText("başqa hesabda paylaşılıb");
    await expect(sheet.locator("dl")).toHaveCount(0);
  });
});

test.describe("folders", () => {
  test('"Hamısı" has no card, but its link opens every video (D23, D36)', async ({ page }) => {
    await open(page, AS.visitor);
    await expect(folders(page).getByRole("link")).toHaveCount(2);
    await expect(folders(page).getByRole("link").first()).toContainText("Əməkdaşlıqlar");
    await expect(folders(page).getByText(/^(Hamısı|Bütün videolar)$/)).toHaveCount(0);
    await open(page, "page=folder&folder=butun-videolar");
    await expect(tiles(page.getByRole("main"))).toHaveCount(12);
  });

  test("a folder page counts its own videos and names no brands (D20)", async ({ page }) => {
    await open(page, "page=folder&folder=gozellik");
    const main = page.getByRole("main");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gözəllik brendləri üçün");
    await expect(tiles(main)).toHaveCount(7);
    await expect(main.locator("dl")).toContainText("7");
    await expect(main.locator("dl")).not.toContainText("brend");
    await expect(contact(page)).toBeVisible();
  });

  test("the creator deletes their own folder, the videos stay (D30)", async ({ page }) => {
    await open(page, AS.owner);
    // "Əməkdaşlıqlar" fills itself: no menu on it.
    await expect(folders(page).getByRole("button", { name: /^Seçimlər/ })).toHaveCount(1);
    await folders(page).getByRole("button", { name: "Seçimlər: Gözəllik brendləri üçün" }).click();
    await page.getByRole("menuitem", { name: "Sil" }).click();
    await page
      .getByRole("alertdialog")
      .or(page.getByRole("dialog"))
      .getByRole("button", { name: "Sil" })
      .click();
    await expect(folders(page).getByText("Gözəllik brendləri üçün")).toHaveCount(0);
    await expect(folders(page).getByRole("link", { name: /Əməkdaşlıqlar/ })).toBeVisible();
    await expect(tiles(videos(page))).toHaveCount(12);
  });

  test("taking the last video off its brand brings the placeholder back (D33, D39)", async ({ page }) => {
    await open(page, AS.owner, "few");
    await expect(folders(page).getByRole("link", { name: /Əməkdaşlıqlar/ })).toBeVisible();
    await brands(page).getByRole("button", { name: "Kenvue" }).click();
    await videos(page).getByRole("button", { name: "Redaktə et" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.locator("button[aria-pressed=true]").click();
    await sheet.getByRole("button", { name: "Yadda saxla" }).click();
    await expect(sheet).toBeHidden();
    await expect(button(page, /^Əməkdaşlıqlar/)).toBeVisible();
    await expect(folders(page).getByRole("link", { name: /Əməkdaşlıqlar/ })).toHaveCount(0);
  });
});

test.describe("the creator's own tools", () => {
  test("everything to edit is there (D14, D28)", async ({ page }) => {
    await open(page, AS.owner);
    const main = page.getByRole("main");
    await expect(main.getByRole("button", { name: "Video əlavə et" })).toBeVisible();
    await expect(brands(page).getByRole("button", { name: "Brend əlavə et" })).toBeAttached();
    await expect(folders(page).getByRole("button", { name: /Yeni portfolio/ })).toBeAttached();
    await expect(contact(page)).toHaveCount(0);
  });

  test("says why brands can't see the page yet", async ({ page }) => {
    for (const [data, text] of [
      ["few", "Profiliniz yoxlanılır"],
      ["empty", "Səhifənizi hələlik yalnız siz görürsünüz"],
      ["rejected", "Profiliniz təsdiqlənmədi"],
    ]) {
      await open(page, AS.owner, data);
      await expect(page.getByRole("status").filter({ hasText: text, visible: true })).toBeVisible();
    }
  });
});

test.describe("computers", () => {
  test.use({ viewport: COMPUTER });

  // The same page inside the brand's dashboard: Müraciətlər, an applicant's window (D38).
  test("the applicant window shows a brand only what is there", async ({ page }) => {
    const applicant = async (id: string) => {
      await page.goto(`/az/ui-kit/dashboard/pages?page=applications&open=${id}`);
      const sheet = page.getByRole("dialog");
      await expect(sheet.locator("section[aria-labelledby=peek-videos]")).toBeVisible();
      for (const name of [/əlavə et/, /Yeni portfolio/, /^Seçimlər/])
        await expect(sheet.getByRole("button", { name })).toHaveCount(0);
      return sheet;
    };
    const full = await applicant("a0");
    await expect(full.getByRole("heading", { name: /^Əməkdaşlıq etdiyi brendlər/ })).toBeVisible();
    await expect(full.getByRole("button", { name: /Əməkdaşlıqlar/ })).toBeVisible();
    await expect(full.getByText("Yeni Brend")).toHaveCount(0);

    // A creator without videos and brands: no empty sections, no placeholders.
    const empty = await applicant("a4");
    await expect(
      empty.getByRole("heading", { name: /^(Əməkdaşlıq etdiyi brendlər|Portfoliolar)/ }),
    ).toHaveCount(0);
    await expect(empty.getByText("Əməkdaşlıqlar")).toHaveCount(0);
  });

  for (const who of [AS.visitor, AS.owner])
    test(`the left column fits a low window whole (D6): ${who}`, async ({ page }) => {
      await open(page, who);
      const column = page.locator("aside").first();
      await expect(column).toBeVisible();
      const fits = await column.evaluate((el) => ({
        hidden: el.scrollHeight - el.clientHeight,
        below: el.getBoundingClientRect().bottom - window.innerHeight,
      }));
      expect(fits.hidden).toBeLessThanOrEqual(1);
      expect(fits.below).toBeLessThanOrEqual(0);
    });
});
