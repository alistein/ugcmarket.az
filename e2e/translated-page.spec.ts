import { expect, test } from "@playwright/test";

/**
 * A page translated by the browser: Google Translate swaps every text node for <font> elements, and React
 * then crashed the page when it put an icon before such a text (2026-12-30: a creator could not choose
 * where they film). Runs on the sample portfolio, no account needed.
 */
test.use({ viewport: { width: 375, height: 812 } });

/** What Google Translate does to the DOM. */
function translate() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    if (text.data.trim() && !text.parentElement?.closest("script, style, font")) texts.push(text);
  }
  for (const text of texts) {
    const outer = document.createElement("font");
    const inner = document.createElement("font");
    inner.textContent = text.data;
    outer.append(inner);
    text.replaceWith(outer);
  }
}

test("filming places can be chosen and saved on a translated page", async ({ page }) => {
  await page.goto("/az/ui-kit/portfolio?page=owner&data=few");
  await page.locator("#boost button").first().click();
  const sheet = page.getByRole("dialog");
  const chip = sheet.locator("button[aria-pressed]").first();
  await expect(chip).toBeVisible();
  await page.evaluate(translate);

  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  // The tick is before the label, as on a page that isn't translated.
  await expect(chip.locator("> :first-child")).toHaveJSProperty("tagName", "svg");
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  await chip.click();
  await sheet.locator('input[inputmode="decimal"]').first().fill("150");
  await sheet.locator('[data-slot="sheet-footer"] button').click();
  await expect(sheet).toBeHidden();
  await expect(page.locator("#boost")).toBeVisible();
});

test("React can still place and remove nodes around translated texts", async ({ page }) => {
  await page.goto("/az/ui-kit/portfolio?page=owner&data=few");
  await expect(page.locator("#boost")).toBeVisible();
  const result = await page.evaluate(() => {
    const parent = document.createElement("p");
    const gone = document.createTextNode("old");
    parent.append(gone);
    const font = document.createElement("font");
    gone.replaceWith(font);
    const icon = document.createElement("i");
    parent.insertBefore(icon, gone);
    parent.removeChild(gone);
    const first = document.createElement("b");
    parent.insertBefore(first, font);
    parent.removeChild(icon);
    return parent.innerHTML;
  });
  expect(result).toBe("<b></b><font></font>");
});
