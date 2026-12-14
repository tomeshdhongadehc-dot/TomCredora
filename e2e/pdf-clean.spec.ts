import { expect, test, type Page } from "@playwright/test";
import { PDFParse } from "pdf-parse";

/**
 * Chrome prints the date, the page title and the page address in the margin of every printed page (the "Headers and footers"
 * option, on by default). A resume must carry none of that. It only appears when the page has a margin, so the page margin is
 * zero and the resume's own margins are padding that repeats on every page.
 */
const JD = "We are hiring a Senior Frontend Engineer to build React and TypeScript applications with Next.js, GraphQL APIs and CI/CD on AWS. Docker experience required.";

async function toDesign(page: Page) {
  await page.goto("/build");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Paste the job description").fill(JD);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Choose a template" })).toBeVisible();
}

/** What the browser's own print headers and footers would add: a date and time, the page title, the page address (not the resume's own links). */
const STAMPS = [/\d{1,2}\/\d{1,2}\/\d{4}/, /\d{1,2}:\d{2}/, /localhost/, /3201/, /\/build/, /Build/];

test.describe("a downloaded PDF has no browser header or footer", () => {
  test("printing with the browser's header and footer switched on adds no date, title or address", async ({ page }) => {
    await toDesign(page);
    await page.emulateMedia({ media: "print" });
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true });
    const parser = new PDFParse({ data: pdf });
    const { text, pages } = await parser.getText();
    await parser.destroy();
    expect(pages.length).toBe(1);
    expect(text).toContain("Asha Rao");
    for (const stamp of STAMPS) expect(text, String(stamp)).not.toMatch(stamp);
  });

  test("the page itself has no margin, so there is nothing for the browser to print in", async ({ page }) => {
    await toDesign(page);
    const css = await page.evaluate(() => [...document.querySelectorAll("style")].map((s) => s.textContent ?? "").filter((t) => t.includes("@page")).join("\n"));
    expect(css).toMatch(/@page\s*\{[^}]*margin:\s*0\s*[;}]/);
  });
});
