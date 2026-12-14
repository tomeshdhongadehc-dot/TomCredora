import { expect, test, type Page } from "@playwright/test";

const JD = "Senior Frontend Engineer building React and TypeScript apps with Next.js and AWS. Docker required.";

async function open(page: Page) {
  await page.goto("/studio");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("button", { name: /My resumes/ })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Load example" }).click();
  const views = page.getByRole("tablist", { name: "Workspace view" });
  if (await views.isVisible()) await views.getByRole("tab", { name: "Design" }).click();
}

test.describe("workspace: Layout tab and Job & AI path", () => {
  test("Layout is the first tab, apart from Style", async ({ page }) => {
    await open(page);
    const tabs = page.getByRole("tablist", { name: "Design tools" }).getByRole("tab");
    expect(await tabs.allTextContents()).toEqual(["Layout", "Templates", "Style", "Job & AI", "Export"]);
    await page.getByRole("tab", { name: "Layout" }).click();
    await expect(page.getByRole("heading", { name: "Arrange your resume" })).toBeVisible();
    await expect(page.getByLabel("Heading for Experience")).toBeVisible();
    await page.getByRole("tab", { name: "Style" }).click();
    await expect(page.getByLabel("Heading for Experience")).toHaveCount(0);
    await expect(page.getByLabel("Font")).toBeVisible();
  });

  test("the button sits under the job box and the AI can reword one section by request", async ({ page }) => {
    await page.route("**/api/v1/rewrite", (route) => route.fulfill({ json: { text: "Frontend engineer who leads teams and ships fast, accessible products", novel: [] } }));
    await open(page);
    await page.getByRole("tab", { name: "Job & AI" }).click();
    const tailor = page.getByRole("button", { name: "Tailor with AI" });
    await expect(tailor).toBeDisabled();
    await expect(page.getByText("Paste the job description above")).toBeVisible();
    await page.getByLabel("Paste the job description").fill(JD);
    await expect(tailor).toBeEnabled();
    // the rest of the path: reword the summary in your own words
    const summary = page.locator("details", { hasText: "Summary" }).first();
    await summary.getByRole("button", { name: /Ask the AI/ }).click();
    await summary.getByLabel(/Say what you want/).fill("make it sound more senior");
    await summary.getByRole("button", { name: "Rewrite it" }).click();
    await expect(summary.getByRole("group", { name: "Suggested wording" })).toContainText("leads teams");
    await summary.getByRole("button", { name: "Use this" }).click();
    await expect(summary).toContainText("leads teams");
  });
});

test("an empty piece is written by the AI from what the person describes", async ({ page }) => {
  let sent: Record<string, unknown> = {};
  await page.route("**/api/v1/rewrite", async (route) => {
    sent = JSON.parse(route.request().postData() ?? "{}");
    await route.fulfill({ json: { text: "Led 4 engineers moving the app to AWS, cutting hosting cost by 30%", novel: [] } });
  });
  await open(page);
  await page.getByRole("tab", { name: "Job & AI" }).click();
  const job = page.locator("details", { hasText: "Acme Corp" }).first();
  await job.getByRole("button", { name: /Describe it and let the AI write it: new point/ }).click();
  const write = job.getByRole("button", { name: "Write it" });
  await expect(write).toBeDisabled();
  await job.getByLabel(/Describe it in your own words/).fill("led 4 engineers moving our app to AWS, cut hosting cost by 30%");
  await write.click();
  await expect(job.getByRole("group", { name: "Suggested wording" })).toContainText("cutting hosting cost");
  expect(sent).toMatchObject({ kind: "bullet", text: "", write: true });
  await job.getByRole("button", { name: "Use this" }).click();
  await expect(job).toContainText("(4 points)");
});
