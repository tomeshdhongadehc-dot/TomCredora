import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** The builder's four steps, shown as numbered circles joined by a line. */
const LABELS = ["Details", "Job", "Review", "Design & Export"];
const steps = (page: Page) => page.getByRole("navigation", { name: "Steps" }).getByRole("button");
const step = (page: Page, n: number) => steps(page).nth(n - 1);

async function open(page: Page) {
  await page.goto("/build");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(step(page, 1)).toHaveAttribute("aria-current", "step");
}

async function toLastStep(page: Page) {
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Paste the job description").fill("Senior Frontend Engineer building React and TypeScript apps with Next.js and AWS.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(step(page, 4)).toHaveAttribute("aria-current", "step");
}

test.describe("builder: the stepper", () => {
  test("shows four numbered steps, with the later ones closed", async ({ page }) => {
    await open(page);
    await expect(steps(page)).toHaveCount(4);
    for (const [i, label] of LABELS.entries()) {
      await expect(step(page, i + 1)).toHaveText(`${i + 1}${label}`);
      await expect(step(page, i + 1)).toHaveAccessibleName(`Step ${i + 1}: ${label}`);
    }
    await expect(step(page, 1)).toBeEnabled();
    for (const n of [2, 3, 4]) await expect(step(page, n)).toBeDisabled();
  });

  test("finished steps get a tick and can be opened again", async ({ page }) => {
    await open(page);
    await toLastStep(page);
    for (const n of [1, 2, 3]) await expect(step(page, n)).toHaveAccessibleName(`Step ${n}: ${LABELS[n - 1]}, done`);
    await expect(step(page, 1)).toContainText("\u2713");
    await step(page, 2).click();
    await expect(page.getByLabel("Paste the job description")).toBeVisible();
    await expect(step(page, 4)).toBeEnabled();
  });

  test("Clear goes back to the first step", async ({ page }) => {
    await open(page);
    await toLastStep(page);
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(step(page, 1)).toHaveAttribute("aria-current", "step");
    await expect(step(page, 2)).toBeDisabled();
  });

  test("stays on screen below the navigation bar while the step is scrolled", async ({ page, isMobile }) => {
    await open(page);
    await page.getByRole("button", { name: "Load example" }).click();
    await page.evaluate(() => {
      document.getElementById("main")!.style.paddingBottom = "1600px";
      window.scrollTo({ top: 900, behavior: "instant" });
    });
    await expect(step(page, 1)).toBeInViewport();
    if (!isMobile) {
      const nav = (await page.locator("header .glass-nav").boundingBox())!;
      const bar = (await page.locator(".page-bar").boundingBox())!;
      expect(bar.y).toBeGreaterThanOrEqual(nav.y + nav.height - 1);
    }
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`at ${width}px every name is shown in full, with nothing sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page);
      const cut = await steps(page).locator("span:last-child").evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
      expect(cut).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }

  for (const scheme of ["light", "dark"] as const) {
    test(`passes the accessibility scan (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await open(page);
      await toLastStep(page);
      const found = (await new AxeBuilder({ page }).include(".page-bar").analyze()).violations;
      expect(found.map((v) => v.id)).toEqual([]);
    });
  }
});
