import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const jumpTo = (page: Page, y: number) => page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
const scan = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);

test.describe("home page: floating navigation bar", () => {
  test("is flat at the top, then becomes a pane of glass that stays on screen", async ({ page }) => {
    await page.goto("/");
    const bar = page.locator("header .glass-nav");
    await expect(bar).toHaveAttribute("data-scrolled", "false");
    expect(await bar.evaluate((el) => getComputedStyle(el).backdropFilter)).toBe("none");

    await jumpTo(page, 900);
    await expect(bar).toHaveAttribute("data-scrolled", "true");
    await expect.poll(() => bar.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur");
    expect((await bar.boundingBox())!.y).toBeLessThan(20);
    await expect(page.getByRole("link", { name: "TomCredora" })).toBeInViewport();

    await jumpTo(page, 0);
    await expect(bar).toHaveAttribute("data-scrolled", "false");
  });

  test("stays readable while floating over the dark section", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(() => window.scrollTo({ top: document.getElementById("honesty")!.offsetTop - 20, behavior: "instant" }));
    await expect(page.locator("header .glass-nav")).toHaveAttribute("data-scrolled", "true");
    await page.waitForTimeout(600); // the bar's colours ease in
    expect(await scan(page)).toEqual([]);
  });

  test("a section link lands below the bar, not under it", async ({ page, viewport }) => {
    test.skip(viewport!.width < 1024, "section links are in the menu on small screens");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "FAQ" }).click();
    await expect.poll(async () => (await page.getByRole("heading", { name: "Questions" }).boundingBox())!.y).toBeGreaterThan(76);
  });
});

const SECTIONS = [
  ["Home", "#top"],
  ["How it works", "#how"],
  ["Templates", "#templates"],
  ["Honest AI", "#honesty"],
  ["FAQ", "#faq"],
  ["Guides", "#learn"],
] as const;

test.describe("home page: section bar (large screens)", () => {
  test.beforeEach(({ viewport }) => test.skip(viewport!.width < 1024, "small screens use the menu"));

  test("lists exactly the sections of the page", async ({ page }) => {
    await page.goto("/");
    const links = page.getByRole("navigation", { name: "Sections" }).getByRole("link");
    await expect(links).toHaveCount(SECTIONS.length);
    for (const [i, [name, href]] of SECTIONS.entries()) {
      await expect(links.nth(i)).toHaveAccessibleName(name);
      await expect(links.nth(i)).toHaveAttribute("href", href);
      if (href !== "#top") await expect(page.locator(href)).toHaveCount(1);
    }
  });

  test("goes to a section when pressed, and marks the one being read", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const bar = page.getByRole("navigation", { name: "Sections" });
    const marked = bar.locator('[aria-current="location"]');
    await expect(marked).toHaveAccessibleName("Home");
    for (const [name, href] of [...SECTIONS.slice(1), SECTIONS[0]]) {
      await bar.getByRole("link", { name }).click();
      await expect(marked, name).toHaveAccessibleName(name);
      if (href !== "#top") await expect(page.locator(`${href} h2`)).toBeInViewport();
    }
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("shows the name beside an icon on hover and on keyboard focus", async ({ page }) => {
    await page.goto("/");
    const link = page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "FAQ" });
    const name = link.locator("span");
    await expect(name).toHaveCSS("opacity", "0");
    await link.hover();
    await expect(name).toHaveCSS("opacity", "1");
    await page.mouse.move(600, 400);
    await expect(name).toHaveCSS("opacity", "0");
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Honest AI" }).focus();
    await page.keyboard.press("Tab");
    await expect(name).toHaveCSS("opacity", "1");
  });

  for (const [width, height] of [[1024, 700], [1280, 760], [1600, 900]]) {
    test(`at ${width}x${height}: small, a little above the middle, covering nothing`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      const bar = (await page.getByRole("navigation", { name: "Sections" }).boundingBox())!;
      expect(bar.width).toBeLessThanOrEqual(56);
      expect(bar.height).toBeLessThan(height * 0.5);
      const middle = bar.y + bar.height / 2;
      expect(middle).toBeLessThan(height / 2);
      expect(middle).toBeGreaterThan(height * 0.38);
      const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
      const brand = (await page.getByRole("link", { name: "TomCredora" }).first().boundingBox())!;
      expect(title.x).toBeGreaterThan(bar.x + bar.width);
      expect(brand.x).toBeGreaterThan(bar.x + bar.width);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      expect(await scan(page)).toEqual([]);
    });
  }
});

test.describe("home page: menu on small screens", () => {
  for (const width of [320, 360, 412, 768]) {
    test(`at ${width}px: the bar fits and the menu opens, closes and navigates`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/");
      await expect(page.getByRole("navigation", { name: "Sections" })).toBeHidden();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      const spill = await page.locator("header .glass-nav").evaluate((bar) => {
        const edge = bar.getBoundingClientRect().right;
        return Math.max(...[...bar.querySelectorAll("a, button")].map((e) => e.getBoundingClientRect().right - edge));
      });
      expect(spill).toBeLessThanOrEqual(0);

      const open = page.getByRole("button", { name: "Open the menu" });
      const menu = page.getByRole("dialog", { name: "Menu" });
      await open.click();
      await expect(menu).toBeVisible();
      expect(await scan(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();

      await open.click();
      await menu.getByRole("button", { name: "Close the menu" }).click();
      await expect(menu).toBeHidden();

      await open.click();
      await menu.getByRole("link", { name: "FAQ" }).click();
      await expect(menu).toBeHidden();
      await expect(page.getByRole("heading", { name: "Questions" })).toBeInViewport();

      await open.click();
      await menu.getByRole("link", { name: "My details" }).click();
      await expect(page).toHaveURL(/\/profile$/, { timeout: 20_000 });
    });
  }
});

const MENU = [
  ["My details", "/profile"],
  ["Quick resume", "/quick"],
  ["Builder", "/build"],
  ["Workspace", "/studio"],
  ["Applications", "/jobs"],
] as const;
const PAGES = ["/", "/profile", "/quick", "/build", "/studio", "/jobs", "/ats-resume-templates", "/guides/ats-friendly-resume", "/guides/tailor-resume-to-job-description", "/privacy", "/terms", "/signin", "/signup", "/no-such-page"];

test.describe("the navigation bar is the same on every page", () => {
  for (const path of PAGES) {
    test(`${path}: same menu, this page marked, nothing past the edge`, async ({ page }) => {
      const wide = [1024, 1280];
      for (const width of wide) {
        await page.setViewportSize({ width, height: 760 });
        await page.goto(path);
        await expect(page.locator("header .glass-nav")).toHaveCount(1);
        const nav = page.getByRole("navigation", { name: "Main" });
        for (const [name, href] of MENU) {
          const item = nav.getByRole("link", { name, exact: true });
          await expect(item).toBeVisible();
          await expect(item).toHaveAttribute("href", href);
        }
        await expect(nav.locator('a[aria-current="page"]')).toHaveCount(MENU.some(([, href]) => href === path) ? 1 : 0);
        if (MENU.some(([, href]) => href === path)) await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute("href", path);
        // the sections of a page never appear in the bar, and signing in is not offered on the sign-in pages
        await expect(nav.locator('a[href^="#"]')).toHaveCount(0);
        await expect(nav.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(path.startsWith("/sign") ? 0 : 1);
        await expect(page.getByRole("button", { name: "Open the menu" })).toBeHidden();
        expect(await overflow(page)).toBeLessThanOrEqual(0);
      }
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 760 });
        await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Builder" })).toBeHidden();
        expect(await overflow(page)).toBeLessThanOrEqual(0);
        await page.getByRole("button", { name: "Open the menu" }).click();
        const menu = page.getByRole("dialog", { name: "Menu" });
        for (const [name] of MENU) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(menu).toBeHidden();
      }
    });
  }

  test("the menu takes you from page to page", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.goto("/privacy");
    for (const [name, href] of MENU) {
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${href}(\\?|$)`), { timeout: 20_000 });
    }
  });

  for (const path of ["/profile", "/ats-resume-templates", "/privacy"]) {
    test(`${path}: stays on screen while scrolling, and reads clearly`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await jumpTo(page, 600);
      const bar = page.locator("header .glass-nav");
      await expect(bar).toHaveAttribute("data-scrolled", "true");
      expect((await bar.boundingBox())!.y).toBeLessThan(20);
      await page.waitForTimeout(600);
      expect(await scan(page)).toEqual([]);
    });
  }

  for (const path of ["/quick", "/build"]) {
    test(`${path}: on a large screen the page's own bar sits under the navigation bar`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 700 });
      await page.goto(path);
      await expect(page.getByRole("heading").first()).toBeVisible();
      await page.evaluate(() => document.getElementById("main")!.appendChild(Object.assign(document.createElement("div"), { style: "height:1600px" })));
      await jumpTo(page, 900);
      await page.waitForTimeout(400);
      const bar = (await page.locator("header .glass-nav").boundingBox())!;
      const own = (await page.locator(".page-bar").boundingBox())!;
      expect(bar.y).toBeLessThan(20);
      expect(own.y).toBeGreaterThanOrEqual(bar.y + bar.height);
      expect(own.y).toBeLessThan(110);
    });

    test(`${path}: on a phone only the page's own bar stays, to save room`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 700 });
      await page.goto(path);
      await expect(page.getByRole("heading").first()).toBeVisible();
      await page.evaluate(() => document.getElementById("main")!.appendChild(Object.assign(document.createElement("div"), { style: "height:1600px" })));
      await jumpTo(page, 900);
      await page.waitForTimeout(400);
      await expect(page.locator("header .glass-nav")).not.toBeInViewport();
      expect(Math.round((await page.locator(".page-bar").boundingBox())!.y)).toBe(0);
    });
  }

  test("the navigation bar is left out of the printed resume", async ({ page }) => {
    await page.goto("/build");
    await expect(page.locator("header .glass-nav")).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header .glass-nav")).toBeHidden();
  });
});

const DETAILS = [
  ["Overview", "#top"],
  ["Your field", "#field"],
  ["About you", "#about"],
  ["Skills", "#skills"],
  ["Work experience", "#experience"],
  ["Education", "#education"],
  ["Certifications", "#certifications"],
  ["Projects", "#projects"],
  ["Preview", "#preview"],
] as const;

test.describe("My details: section bar", () => {
  for (const [width, height] of [[1024, 640], [1280, 760], [1600, 900]]) {
    test(`at ${width}x${height}: lists the page's sections and covers nothing`, async ({ page, isMobile }) => {
      test.skip(isMobile, "small screens use the menu");
      await page.setViewportSize({ width, height });
      await page.goto("/profile");
      const bar = page.getByRole("navigation", { name: "Sections" });
      const links = bar.getByRole("link");
      await expect(links).toHaveCount(DETAILS.length);
      for (const [i, [name, href]] of DETAILS.entries()) {
        await expect(links.nth(i)).toHaveAccessibleName(name);
        await expect(links.nth(i)).toHaveAttribute("href", href);
        if (href !== "#top") await expect(page.locator(`${href} h2`)).toHaveText(name);
      }
      const box = (await bar.boundingBox())!;
      const top = (await page.locator("header .glass-nav").boundingBox())!;
      const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
      expect(box.width).toBeLessThanOrEqual(56);
      expect(box.y).toBeGreaterThanOrEqual(top.y + top.height);
      expect(box.y + box.height).toBeLessThan(height - 40);
      expect(title.x).toBeGreaterThan(box.x + box.width);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      expect(await scan(page)).toEqual([]);
    });
  }

  for (const height of [640, 900]) {
    test(`at height ${height}: each button goes to its section, which is then the one marked`, async ({ page, isMobile }) => {
      test.skip(isMobile, "small screens use the menu");
      await page.setViewportSize({ width: 1280, height });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/profile");
      const bar = page.getByRole("navigation", { name: "Sections" });
      const marked = bar.locator('[aria-current="location"]');
      await expect(marked).toHaveAccessibleName("Overview");
      for (const [name, href] of [...DETAILS.slice(1), ...[...DETAILS].reverse()]) {
        await bar.getByRole("link", { name, exact: true }).click();
        if (href !== "#top") {
          await expect(page.locator(`${href} h2`)).toBeInViewport();
          expect((await page.locator(`${href} h2`).boundingBox())!.y, `${name} is below the navigation bar`).toBeGreaterThan(76);
        }
        await expect(marked, name).toHaveAccessibleName(name);
      }
    });
  }

  test("on a phone the sections are in the menu, and nothing typed is lost by using them", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 740 });
    await page.goto("/profile");
    await page.getByLabel("Full name").fill("Asha Rao");
    await expect(page.getByRole("navigation", { name: "Sections" })).toBeHidden();
    await page.getByRole("button", { name: "Open the menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    for (const [name] of DETAILS.slice(1)) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Home", exact: true })).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await menu.getByRole("link", { name: "Education", exact: true }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator("#education h2")).toBeInViewport();
    await expect(page.getByLabel("Full name")).toHaveValue("Asha Rao");
  });
});

test("the workspace fits the screen: its three columns scroll inside it, not the page", async ({ page, isMobile }) => {
  test.skip(isMobile, "the three columns show on wide screens");
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto("/studio");
  await expect(page.getByRole("heading", { name: "Choose a template" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  const panel = page.getByRole("complementary", { name: "Design and export" });
  expect(await panel.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
});

test.describe("the workspace has the same navigation bar as every other page", () => {
  const bar = (page: Page) => page.locator("header .glass-nav");
  const shape = async (page: Page) => {
    await expect(bar(page)).toHaveAttribute("data-scrolled", "false");
    const b = (await bar(page).boundingBox())!;
    const look = await bar(page).evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).backdropFilter, getComputedStyle(el).boxShadow]);
    return { box: [b.x, b.y, b.width, b.height].map(Math.round), look };
  };

  for (const [width, height] of [[390, 740], [1280, 760], [1600, 900]]) {
    test(`at ${width}x${height}: same size, place and look at the top`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/jobs");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const elsewhere = await shape(page);
      await page.goto("/studio");
      await expect(page.getByRole("button", { name: /My resumes/ })).toBeVisible();
      expect(await shape(page)).toEqual(elsewhere);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    });
  }

  test("it turns to glass while a column is scrolled, and back at the top", async ({ page, isMobile }) => {
    test.skip(isMobile, "the three columns show on wide screens");
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.goto("/studio");
    await expect(page.getByRole("heading", { name: "Choose a template" })).toBeVisible();
    const panel = page.getByRole("tabpanel");
    await panel.hover();
    await page.mouse.wheel(0, 500);
    await expect(bar(page)).toHaveAttribute("data-scrolled", "true");
    await expect.poll(() => bar(page).evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur");
    await page.mouse.wheel(0, -2000);
    await expect(bar(page)).toHaveAttribute("data-scrolled", "false");
  });

  test("leaving the workspace, the bar follows the page again", async ({ page, isMobile }) => {
    test.skip(isMobile, "uses the menu in the bar");
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.goto("/studio");
    await expect(page.getByRole("heading", { name: "Choose a template" })).toBeVisible();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "My details" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Your details, filled once" })).toBeVisible({ timeout: 20_000 });
    await expect(bar(page)).toHaveAttribute("data-scrolled", "false");
    await jumpTo(page, 600);
    await expect(bar(page)).toHaveAttribute("data-scrolled", "true");
  });
});
