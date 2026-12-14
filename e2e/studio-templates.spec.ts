import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { PRESETS } from "../src/lib/templates";

/** The workspace shows five templates and a card that brings out the rest. */
const cards = (page: Page) => page.getByRole("radiogroup", { name: "Template", exact: true }).getByRole("radio");
const names = (page: Page) => cards(page).locator("span.text-sm").allTextContents();
const more = (page: Page) => page.getByRole("button", { name: /Show more templates/ });
const fewer = (page: Page) => page.getByRole("button", { name: /Show fewer templates/ });
const firstFive = PRESETS.slice(0, 5).map((p) => p.name);

async function open(page: Page) {
  await page.goto("/studio");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await design(page);
}

/** Wait for the workspace, then (on a phone, where one column shows at a time) go to the design column. */
async function design(page: Page) {
  await expect(page.getByRole("button", { name: /My resumes/ })).toBeVisible({ timeout: 20_000 });
  const views = page.getByRole("tablist", { name: "Workspace view" });
  if (await views.isVisible()) await views.getByRole("tab", { name: "Design" }).click();
  await expect(page.getByRole("heading", { name: "Choose a template" })).toBeVisible();
}

test.describe("workspace: a short list of templates", () => {
  test("starts with five and a card saying how many more there are", async ({ page }) => {
    await open(page);
    await expect(cards(page)).toHaveCount(5);
    expect(await names(page)).toEqual(firstFive);
    await expect(more(page)).toContainText(`+${PRESETS.length - 5}`);
    await expect(more(page)).toContainText(`${PRESETS.length - 5} more designs`);
    await expect(more(page)).toHaveAttribute("aria-expanded", "false");
    // the others are not on the page at all, so they cost nothing
    await expect(page.getByRole("radio", { name: /^Slate/ })).toHaveCount(0);
  });

  test("the card shows every template, and closes the list again", async ({ page }) => {
    await open(page);
    await more(page).click();
    await expect(cards(page)).toHaveCount(PRESETS.length);
    await expect(fewer(page)).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("radio", { name: new RegExp(`^${PRESETS[5].name}`) })).toBeFocused();
    await fewer(page).click();
    await expect(cards(page)).toHaveCount(5);
    await expect(more(page)).toBeInViewport();
  });

  test("a template chosen from the long list stays in the short one, also after a reload", async ({ page }) => {
    await open(page);
    await more(page).click();
    await page.getByRole("radio", { name: /^Slate/ }).click();
    await fewer(page).click();
    await expect(cards(page)).toHaveCount(5);
    expect(await names(page)).toEqual([...firstFive.slice(0, 4), "Slate"]);
    await expect(page.getByRole("radio", { name: /^Slate/ })).toHaveAttribute("aria-checked", "true");
    await page.waitForTimeout(700);
    await page.reload();
    await design(page);
    await expect(page.getByRole("radio", { name: /^Slate/ })).toHaveAttribute("aria-checked", "true");
    await expect(cards(page)).toHaveCount(5);
  });

  test("a filter shows its own short list, with the card only when there is more", async ({ page }) => {
    await open(page);
    for (const tag of [...new Set(PRESETS.flatMap((p) => p.tags).filter((t) => !/page/i.test(t)))]) {
      await page.getByRole("button", { name: tag, exact: true }).click();
      // what matches, plus the chosen template (Classic), which stays visible
      const total = PRESETS.filter((p) => p.tags.includes(tag) || p.id === PRESETS[0].id).length;
      await expect(cards(page), tag).toHaveCount(Math.min(total, 5));
      await expect(more(page), tag).toHaveCount(total > 5 ? 1 : 0);
      await expect(page.getByRole("radio", { name: /^Classic/ })).toHaveCount(1);
    }
  });

  test("nothing sideways and no accessibility problems, short or long", async ({ page }) => {
    await open(page);
    const check = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const found = (await new AxeBuilder({ page }).include("[role=tabpanel]").analyze()).violations;
      expect(found.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    };
    await check();
    await more(page).click();
    await expect(cards(page)).toHaveCount(PRESETS.length);
    await check();
  });

  test("the guided builder still shows them all", async ({ page }) => {
    await page.goto("/build");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.getByRole("button", { name: "Load example" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Paste the job description").fill("Senior Frontend Engineer building React and TypeScript apps with Next.js and AWS.");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(cards(page)).toHaveCount(PRESETS.length);
    await expect(more(page)).toHaveCount(0);
  });
});
