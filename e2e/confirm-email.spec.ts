import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** The page the email button opens (test-only fake sign-in: the token "mock-<address>" is a good link, anything else an expired one). */
const GOOD = "/auth/confirm?token_hash=mock-meera%40example.com&type=email";
const box = (page: Page) => page.getByRole("checkbox", { name: /18 or older/ });
const confirm = (page: Page) => page.getByRole("button", { name: "Confirm my email" });
const signedIn = (page: Page) => page.evaluate(() => localStorage.getItem("arb.mockauth") !== null);
const alertBox = (page: Page) => page.getByRole("main").getByRole("alert").filter({ hasText: /\S/ });

async function open(page: Page, path = GOOD) {
  await page.goto("/signin");
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

test.describe("the confirmation page behind the email button", () => {
  test("opening the link signs nobody in: only the tick and the button do", async ({ page }) => {
    await open(page);
    await page.waitForTimeout(1500); // a mail scanner or a slow page would have had time to act by now
    expect(await signedIn(page)).toBe(false);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Confirm your email");
  });

  test("the button is off until the box is ticked, and off again when it is unticked", async ({ page }) => {
    await open(page);
    await expect(box(page)).not.toBeChecked();
    await expect(confirm(page)).toBeDisabled();
    await expect(page.getByRole("main")).toContainText("Tick the box above to turn on the button.");
    await box(page).check();
    await expect(confirm(page)).toBeEnabled();
    await box(page).uncheck();
    await expect(confirm(page)).toBeDisabled();
    expect(await signedIn(page)).toBe(false);
  });

  test("names the Terms and Privacy pages in the label and opens them in a new tab", async ({ page }) => {
    await open(page);
    const label = page.getByRole("main").locator("label", { has: box(page) });
    await expect(label).toContainText("you can delete them any time");
    await expect(label.getByRole("link", { name: /^Terms/ })).toHaveAttribute("target", "_blank");
    await expect(label.getByRole("link", { name: /^Privacy/ })).toHaveAttribute("rel", /noopener/);
  });

  test("ticking and pressing the button signs in and moves on to the account page", async ({ page }) => {
    await open(page);
    await box(page).check();
    await confirm(page).click();
    await expect(page).not.toHaveURL(/auth\/confirm/, { timeout: 20_000 });
    expect(await signedIn(page)).toBe(true);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("arb.mockauth")!).email)).toBe("meera@example.com");
  });

  test("an expired or used link says so, offers a new one and signs nobody in", async ({ page }) => {
    await open(page, "/auth/confirm?token_hash=expired&type=email");
    await box(page).check();
    await confirm(page).click();
    await expect(alertBox(page)).toContainText("expired or was already used");
    await expect(page.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/signin");
    expect(await signedIn(page)).toBe(false);
  });

  test("a link with no token, or an unknown type, is turned away at once", async ({ page }) => {
    for (const path of ["/auth/confirm", "/auth/confirm?token_hash=abc", "/auth/confirm?token_hash=abc&type=recovery", "/auth/confirm?type=email"]) {
      await open(page, path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("This link cannot be used");
      await expect(alertBox(page)).toContainText("expired or was already used");
      await expect(page.getByRole("checkbox")).toHaveCount(0);
    }
  });

  test("is hidden from search engines and shows no Sign in button in the header", async ({ page }) => {
    await open(page);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("navigation").getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
    const robots = await page.request.get("/robots.txt");
    expect(await robots.text()).toContain("Disallow: /auth/");
  });

  test("fits a 320px phone, has big tap targets and passes the accessibility scan (light and dark, with an error showing)", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, "/auth/confirm?token_hash=expired&type=email");
      await box(page).check();
      await confirm(page).click();
      await expect(alertBox(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      expect((await confirm(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await page.getByRole("main").locator("label", { has: box(page) }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude("nextjs-portal").analyze();
      expect(r.violations.map((v) => `${scheme} ${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    }
  });
});
