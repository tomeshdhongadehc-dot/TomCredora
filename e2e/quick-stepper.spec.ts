import { expect, test, type Page } from "@playwright/test";
import { goStep } from "./quick-steps";

const JD = "Senior Frontend Engineer building React and TypeScript apps with Next.js, GraphQL and AWS. Docker required.";
const current = (page: Page) => page.getByRole("navigation", { name: "Steps" }).locator('[aria-current="step"]');
const create = (page: Page) => page.getByRole("button", { name: /Create (my resume|again)|Creating/ });
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function fresh(page: Page) {
  await page.goto("/quick");
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload();
  await expect(current(page)).toHaveAccessibleName("Step 1: Details");
}
async function mockTailor(page: Page) {
  await page.route("**/api/v1/tailor", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}");
    await route.fulfill({ json: { resume: body.profile, issues: [], questions: [], ledger: [] } });
  });
}
async function made(page: Page) {
  await fresh(page);
  await mockTailor(page);
  await page.getByRole("button", { name: "Load example details" }).click();
  await goStep(page, "Job");
  await page.getByLabel("Paste the job description").fill(JD);
  await goStep(page, "Create");
  await page.getByLabel(/These details are accurate/).check();
  await create(page).click();
  await expect(current(page)).toHaveAccessibleName("Step 4: Check", { timeout: 20_000 });
}

test.describe("the steps of the quick resume", () => {
  test("only one step is on screen, and Next explains what is missing", async ({ page }) => {
    await fresh(page);
    await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
    await expect(page.getByLabel("Paste the job description")).toHaveCount(0);
    await expect(create(page)).toHaveCount(0);

    await page.getByRole("button", { name: "Next: Job" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Add your details first");
    await expect(current(page)).toHaveAccessibleName("Step 1: Details");

    await page.getByRole("button", { name: "Load example details" }).click();
    await page.getByRole("button", { name: "Next: Job" }).click();
    await expect(current(page)).toHaveAccessibleName("Step 2: Job");
    await expect(page.getByRole("heading", { name: "Your details" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Step 1: Details, done" })).toBeVisible();

    await page.getByRole("button", { name: "Next: Create" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Add the job description first");
    await page.getByLabel("Paste the job description").fill(JD);
    await page.getByRole("button", { name: "Next: Create" }).click();
    await expect(current(page)).toHaveAccessibleName("Step 3: Create");
    await expect(page.getByRole("button", { name: "Next: Check" })).toHaveCount(0); // nothing to check yet
    await page.getByRole("button", { name: "Back" }).click();
    await expect(current(page)).toHaveAccessibleName("Step 2: Job");
  });

  test("a new step starts at the top and takes the focus", async ({ page }) => {
    await made(page);
    await goStep(page, "Edit");
    await page.getByRole("button", { name: "Next: Download" }).scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Next: Download" }).click();
    await expect(page.getByRole("group", { name: "Step 6 of 6: Download" })).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("Back, Forward and reload stay on the right step", async ({ page }) => {
    await made(page);
    await goStep(page, "Edit");
    await goStep(page, "Download");
    await page.goBack();
    await expect(current(page)).toHaveAccessibleName(/^Step 5: Edit/);
    await page.goForward();
    await expect(current(page)).toHaveAccessibleName(/^Step 6: Download/);
    await page.waitForTimeout(700);
    await page.reload();
    await expect(current(page)).toHaveAccessibleName(/^Step 6: Download/);
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeVisible();
    // coming back without a step in the address opens the result
    await page.goto("/quick");
    await expect(current(page)).toHaveAccessibleName(/^Step 4: Check/);
  });

  test("a link to a step that has nothing to show yet opens the job step", async ({ page }) => {
    await fresh(page);
    await page.goto("/quick?step=download");
    await expect(current(page)).toHaveAccessibleName("Step 2: Job");
    await page.goto("/quick?step=nonsense");
    await expect(current(page)).toHaveAccessibleName("Step 1: Details");
  });

  test("a returning person with a profile starts at the job", async ({ page }) => {
    await fresh(page);
    await page.getByRole("button", { name: "Load example details" }).click();
    await page.waitForTimeout(700);
    await page.goto("/quick");
    await expect(current(page)).toHaveAccessibleName("Step 2: Job");
  });

  test("what was typed or suggested stays while moving between steps", async ({ page }) => {
    await made(page);
    await goStep(page, "Job");
    await page.getByLabel("Or paste a link to the job").fill("https://jobs.example-company.com/half-typed");
    await goStep(page, "Edit");
    await page.route("**/api/v1/bullet", (route) => route.fulfill({ json: { text: "A shorter point that is waiting to be chosen", novel: [] } }));
    await page.getByRole("button", { name: /^Make shorter/ }).first().click();
    await expect(page.getByRole("group", { name: "Suggested wording" })).toBeVisible();
    await goStep(page, "Job");
    await expect(page.getByLabel("Or paste a link to the job")).toHaveValue("https://jobs.example-company.com/half-typed");
    await goStep(page, "Edit");
    await expect(page.getByRole("group", { name: "Suggested wording" })).toContainText("waiting to be chosen");
  });

  test("a change on one step is measured again when the edit step is opened", async ({ page }) => {
    await made(page);
    await goStep(page, "Edit");
    await expect(page.getByLabel("Page fit")).toContainText("1 page.");
    await goStep(page, "Download");
    await goStep(page, "Edit");
    await expect(page.getByLabel("Page fit")).toContainText("1 page.");
  });

  test("points waiting for an answer come first on the check step", async ({ page }) => {
    await fresh(page);
    await page.route("**/api/v1/tailor", async (route) => {
      const body = JSON.parse(route.request().postData() ?? "{}");
      const exp = body.profile.experience[0];
      const original = exp.bullets[0];
      exp.bullets[0] = `Spearheaded ${original}`;
      await route.fulfill({ json: { resume: body.profile, issues: [], questions: [], ledger: [{ roleId: exp.id, position: 0, text: exp.bullets[0], from: 0, original, needsMetric: false, status: "needs-confirmation", reasons: ["New wording."] }] } });
    });
    await page.getByRole("button", { name: "Load example details" }).click();
    await goStep(page, "Job");
    await page.getByLabel("Paste the job description").fill(JD);
    await goStep(page, "Create");
    await page.getByLabel(/These details are accurate/).check();
    await create(page).click();
    const confirm = page.getByRole("region", { name: "Bullets to confirm" });
    const score = page.getByRole("heading", { name: "Your resume vs. this job" });
    await expect(confirm).toBeVisible({ timeout: 20_000 });
    expect((await confirm.boundingBox())!.y).toBeLessThan((await score.boundingBox())!.y);
    const before = (await score.boundingBox())!.y;
    await confirm.getByRole("button", { name: "It is true, keep it" }).click();
    await expect(confirm).toHaveCount(0);
    // answered: the step is ticked once the person moves on, and the cards stay in the same order
    expect((await score.boundingBox())!.y).toBeLessThan(before);
    await goStep(page, "Edit");
    await expect(page.getByRole("button", { name: "Step 4: Check, done" })).toBeVisible();
  });

  test("the resume sits beside the step on a wide screen, and one tap away on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await made(page);
    const preview = page.getByRole("region", { name: "Resume preview" });
    await expect(preview).toBeVisible();
    await expect(page.getByRole("button", { name: "See resume" })).toBeHidden();
    const left = (await page.getByRole("heading", { name: "Your resume vs. this job" }).boundingBox())!;
    expect((await preview.boundingBox())!.x).toBeGreaterThan(left.x + 200);
    await page.getByLabel("Resume template").selectOption("scholar");
    await expect(preview.locator("header.rp-head3").first()).toBeVisible();

    await page.setViewportSize({ width: 390, height: 800 });
    await expect(preview).toBeHidden();
    await page.getByRole("button", { name: "See resume" }).click();
    await expect(preview).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your resume vs. this job" })).toBeHidden();
    await page.getByRole("button", { name: "This step" }).click();
    await expect(preview).toBeHidden();
    // moving on always shows the step, not the preview
    await page.getByRole("button", { name: "See resume" }).click();
    await goStep(page, "Edit");
    await expect(page.getByRole("heading", { name: "Edit and improve your content" })).toBeVisible();
  });

  test("the steps stay at the top while scrolling and can be used from the keyboard", async ({ page }) => {
    await made(page);
    await goStep(page, "Edit");
    await page.mouse.wheel(0, 1500);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    const nav = page.getByRole("navigation", { name: "Steps" });
    await expect.poll(async () => (await nav.boundingBox())!.y).toBeLessThan(120) /* it sticks just under the navigation bar */;
    await page.getByRole("button", { name: /^Step 6: Download/ }).focus();
    await page.keyboard.press("Enter");
    await expect(current(page)).toHaveAccessibleName(/^Step 6: Download/);
  });

  for (const width of [320, 390]) {
    test(`all six steps fit a ${width}px screen with readable names`, async ({ page }) => {
      await page.setViewportSize({ width, height: 760 });
      await made(page);
      for (const step of ["Details", "Job", "Create", "Check", "Edit", "Download"] as const) {
        await goStep(page, step);
        expect(await overflow(page), step).toBeLessThanOrEqual(0);
      }
      const cut = await page.getByRole("navigation", { name: "Steps" }).locator("button > span:last-child").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
      expect(cut, "step names cut off").toEqual([]);
    });
  }
});
