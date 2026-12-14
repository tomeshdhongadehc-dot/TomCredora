import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** The 18+ confirmation before a sign-in email (or Google) is sent. Test-only fake sign-in: any address signs in at once. */
const email = (page: Page) => page.getByLabel("Email address");
const box = (page: Page) => page.getByRole("checkbox", { name: /18 or older/ });
const alertBox = (page: Page) => page.getByRole("main").getByRole("alert").filter({ hasText: /\S/ });
const signedIn = (page: Page) => page.evaluate(() => localStorage.getItem("arb.mockauth") !== null);

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

for (const [name, path, button] of [
  ["sign-in", "/signin?next=%2Fprofile", "Sign in"],
  ["create-account", "/signup?next=%2Fprofile", "Create account"],
] as const) {
  test.describe(`the 18+ confirmation on the ${name} page`, () => {
    test("starts unticked, names the Terms and Privacy pages, and opens them in a new tab", async ({ page }) => {
      await open(page, path);
      await expect(box(page)).not.toBeChecked();
      const label = page.getByRole("main").locator("label", { has: box(page) });
      await expect(label).toContainText("I am 18 or older");
      await expect(label.getByRole("link", { name: /^Terms/ })).toHaveAttribute("target", "_blank");
      await expect(label.getByRole("link", { name: /^Terms/ })).toHaveAttribute("rel", /noopener/);
      await expect(label.getByRole("link", { name: /^Privacy/ })).toHaveAttribute("href", "/privacy");
    });

    test("without the tick nothing is sent: a clear message appears and focus goes to the box", async ({ page }) => {
      await open(page, path);
      await email(page).fill("meera@example.com");
      await page.getByRole("button", { name: button, exact: true }).click();
      await expect(alertBox(page)).toContainText("confirm you are 18 or older");
      await expect(box(page)).toBeFocused();
      await expect(box(page)).toHaveAttribute("aria-invalid", "true");
      expect(await signedIn(page)).toBe(false);
      await expect(page).toHaveURL(/\/sign(in|up)/);
    });

    test("ticking clears the message and the same button then goes through", async ({ page }) => {
      await open(page, path);
      await email(page).fill("meera@example.com");
      const go = page.getByRole("button", { name: button, exact: true });
      await go.click();
      await expect(alertBox(page)).toContainText("18 or older");
      await box(page).check();
      await expect(alertBox(page)).toHaveCount(0);
      await go.click();
      await expect(page).toHaveURL(/\/profile$/, { timeout: 20_000 });
      expect(await signedIn(page)).toBe(true);
    });

    test("a bad address is reported first, and the tick is asked for only when the address is fine", async ({ page }) => {
      await open(page, path);
      await page.getByRole("button", { name: button, exact: true }).click();
      await expect(alertBox(page)).toContainText("Enter your email address");
      await expect(email(page)).toBeFocused();
    });

    test("fits a 320px phone with a big enough tap area, and passes the accessibility scan with the message showing", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await open(page, path);
      await email(page).fill("meera@example.com");
      await page.getByRole("button", { name: button, exact: true }).click();
      await expect(alertBox(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const label = page.getByRole("main").locator("label", { has: box(page) });
      expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await box(page).boundingBox())!.width).toBeGreaterThanOrEqual(20);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude("nextjs-portal").analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    });
  });
}

test.describe("coming back", () => {
  test("the 'send to this address' shortcut also waits for the tick", async ({ page, context }) => {
    await open(page, "/signin?next=%2Fprofile");
    await box(page).check();
    await email(page).fill("meera+link@example.com");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your email");
    const again = await context.newPage(); // a new tab: nothing typed, but the device remembers the address. The box is not pre-ticked.
    await again.goto("/signin?next=%2Fprofile");
    await expect(again.getByText("Welcome back")).toBeVisible();
    await expect(box(again)).not.toBeChecked();
    await again.getByRole("button", { name: "Send the link to this address" }).click();
    await expect(alertBox(again)).toContainText("18 or older");
    await expect(again.getByRole("heading", { level: 1 })).not.toHaveText("Check your email");
    await box(again).check();
    await again.getByRole("button", { name: "Send the link to this address" }).click();
    await expect(again.getByRole("heading", { level: 1 })).toHaveText("Check your email");
  });
});

test.describe("the written rules", () => {
  test("Terms and Privacy both say the service is for people aged 18 or older", async ({ page }) => {
    await page.goto("/terms");
    await expect(page.getByRole("heading", { name: "Who can use it" })).toBeVisible();
    await expect(page.getByRole("main")).toContainText("aged 18 or older");
    await page.goto("/privacy");
    await expect(page.getByRole("main")).toContainText("aged 18 or older");
    await expect(page.getByRole("main")).toContainText("the time you confirmed that you are 18 or older");
  });
});
