import { expect, test, type Page } from "@playwright/test";

const DAY = 86_400_000;

/** Four applications at different stages, written straight into the browser's saved data. */
async function seed(page: Page) {
  await page.goto("/jobs");
  await page.evaluate((day) => {
    localStorage.clear();
    const now = Date.now();
    const mk = (id: string, title: string, company: string, status: string, applied: number | null, note: string, age: number) => ({
      id, name: `${title} at ${company}`, updatedAt: now - age * day,
      draft: { job: { title, company, url: "", status, note, createdAt: now - (age + 1) * day, appliedAt: applied === null ? null : now - applied * day, fp: id } },
    });
    const items = [
      mk("r-aaaa1111", "Frontend Engineer", "Acme", "applied", 9, "", 1),
      mk("r-bbbb2222", "Data Analyst", "Initech", "interview", 6, "Call Priya on Monday", 2),
      mk("r-cccc3333", "Designer", "Zed", "saved", null, "", 3),
      mk("r-dddd4444", "Writer", "Beta", "offer", 20, "", 4),
    ];
    localStorage.setItem("arb.workspace.v1", JSON.stringify({ activeId: items[0].id, items: items.map((i) => ({ id: i.id, name: i.name, updatedAt: i.updatedAt })) }));
    for (const i of items) localStorage.setItem(`arb.resume.${i.id}`, JSON.stringify(i.draft));
  }, DAY);
  await page.reload();
  await expect(page.getByRole("list", { name: "Applications" }).getByRole("listitem")).toHaveCount(4);
}
const rows = (page: Page) => page.getByRole("list", { name: "Applications" }).getByRole("listitem");

test.describe("applications: summary, search, order and next steps", () => {
  test("the summary counts each stage and the reply rate", async ({ page }) => {
    await seed(page);
    const sum = page.getByRole("list", { name: "Summary" }).or(page.locator("dl[aria-label=Summary]"));
    await expect(sum).toContainText("Tracked");
    await expect(sum.locator("div", { hasText: /^Tracked/ })).toContainText("4");
    await expect(sum.locator("div", { hasText: /^In progress/ })).toContainText("2");
    await expect(page.getByText("67% of the applications you sent have reached an interview or an offer.")).toBeVisible();
  });

  test("search finds by title, company or note, and says so when nothing matches", async ({ page }) => {
    await seed(page);
    await page.getByLabel("Search").fill("priya");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("Data Analyst");
    await page.getByLabel("Search").fill("zzz");
    await expect(page.getByText('Nothing matches "zzz".')).toBeVisible();
    await page.getByRole("button", { name: "Show all applications" }).click();
    await expect(rows(page)).toHaveCount(4);
  });

  test("sorting by company and by how far along", async ({ page }) => {
    await seed(page);
    await page.getByLabel("Sort by").selectOption("company");
    await expect(rows(page).first()).toContainText("Acme");
    await page.getByLabel("Sort by").selectOption("stage");
    await expect(rows(page).first()).toContainText("Writer");
  });

  test("each card shows its progress, a follow-up nudge when it has waited, and a next-step button", async ({ page }) => {
    await seed(page);
    const acme = rows(page).filter({ hasText: "Frontend Engineer" });
    await expect(acme.getByRole("img", { name: "Progress: Applied, step 2 of 4" })).toBeVisible();
    await expect(acme).toContainText("Applied 9 days ago with no update");
    await expect(rows(page).filter({ hasText: "Data Analyst" })).not.toContainText("no update");
    await acme.getByRole("button", { name: "Got an interview" }).click();
    await expect(acme.getByLabel("Stage")).toHaveValue("interview");
    await expect(acme.getByRole("img", { name: "Progress: Interview, step 3 of 4" })).toBeVisible();
    await expect(acme).not.toContainText("no update");
    await acme.getByRole("button", { name: /^Mark .* as rejected/ }).click();
    await expect(acme.getByLabel("Stage")).toHaveValue("rejected");
    await expect(acme).toContainText("Closed.");
    // an offer has no next step
    await expect(rows(page).filter({ hasText: "Writer" }).getByRole("button", { name: /Got an|I applied/ })).toHaveCount(0);
  });

  test("nothing sideways at phone width", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await seed(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});
