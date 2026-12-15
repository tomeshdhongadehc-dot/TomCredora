import { expect, test, type Page } from "@playwright/test";
import { PDFParse } from "pdf-parse";
import { SAMPLE_RESUME } from "../src/lib/sample";

/** The example resume with its jobs repeated `times` over: one page at 1, a little over two at 3, nearly three at 6. */
const longResume = (times: number) => ({ ...SAMPLE_RESUME, experience: Array.from({ length: times }, (_, k) => SAMPLE_RESUME.experience.map((e, i) => ({ ...e, id: `x${k}-${i}` }))).flat() });

async function open(page: Page, times: number) {
  await page.goto("/studio");
  await page.evaluate((r) => { localStorage.clear(); localStorage.setItem("arb.draft.v1", JSON.stringify({ resume: r })); }, longResume(times));
  await page.goto("/studio");
  const preview = page.locator("[data-resume-paper]");
  const tab = page.getByRole("tab", { name: /Preview/ });
  await preview.or(tab).first().waitFor();
  if (!(await preview.isVisible())) await tab.click(); // phones show one view at a time
  await expect(preview).toBeVisible();
}

const printed = async (page: Page) => {
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ preferCSSPageSize: true });
  await page.emulateMedia({ media: null });
  const p = new PDFParse({ data: pdf });
  const r = await p.getText();
  await p.destroy();
  return r.pages.map((pg) => pg.text.split("\n").map((l) => l.trim()).filter(Boolean));
};

const dashed = (page: Page) => page.locator("div.border-dashed.border-accent\\/70");

test.describe("the page breaks the preview shows are the ones that print", () => {
  test("a one page resume shows no breaks and no page count", async ({ page }) => {
    await open(page, 1);
    await expect(dashed(page)).toHaveCount(0);
    await expect(page.getByText(/^\d+ pages$/)).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "fits on one page" })).toHaveCount(1);
  });

  for (const times of [3, 6]) {
    test(`a longer resume (${times}x the jobs): the preview and the PDF agree on the page count and on where page 2 starts`, async ({ page }) => {
      await open(page, times);
      const pdf = await printed(page);
      expect(pdf.length).toBeGreaterThan(1);
      await expect(dashed(page)).toHaveCount(pdf.length - 1);
      await expect(page.getByText(`${pdf.length} pages`, { exact: true })).toBeVisible();
      await expect(page.getByRole("status").filter({ hasText: `${pdf.length} pages long` })).toHaveCount(1);

      // the block just under the first line is the first thing on page 2 of the PDF
      const first = dashed(page).first();
      await first.scrollIntoViewIfNeeded();
      const box = (await first.boundingBox())!;
      const article = (await page.locator("[data-resume-paper]").boundingBox())!;
      const under = await page.evaluate(([x, y]) => {
        const el = document.elementFromPoint(x, y);
        const block = el?.closest("h2, li, p, div[style*='break-inside']") ?? el;
        return (block?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 18).toLowerCase();
      }, [article.x + article.width / 2, box.y + 8] as [number, number]);
      expect(under.length).toBeGreaterThan(2);
      expect(pdf[1][0].replace(/\s+/g, " ").toLowerCase().startsWith(under.slice(0, 8)), `page 2 starts with "${pdf[1][0]}" but the line is above "${under}"`).toBe(true);
    });
  }

  test("no section heading is left alone at the bottom of a page", async ({ page }) => {
    for (const times of [2, 3, 4, 5, 6]) {
      await open(page, times);
      const pdf = await printed(page);
      const headings = ["summary", "skills", "experience", "education", "certifications"];
      for (const lines of pdf.slice(0, -1)) expect(headings, `a heading ends a page (${times}x): ${lines.slice(-2).join(" | ")}`).not.toContain(lines[lines.length - 1].toLowerCase());
    }
  });

  test("the lines do not catch clicks and are hidden from screen readers", async ({ page }) => {
    await open(page, 3);
    await expect(dashed(page).first().locator("xpath=ancestor::div[@aria-hidden='true'][1]")).toHaveCount(1);
    await expect(dashed(page).first().locator("xpath=ancestor::div[contains(@class,'pointer-events-none')][1]")).toHaveCount(1);
  });
});
