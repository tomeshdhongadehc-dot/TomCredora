import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

/** The TomCredora mark in the header, and the icon files that carry it. */
const png = (b: Buffer) => ({ signature: b.subarray(0, 8).toString("hex"), w: b.readUInt32BE(16), h: b.readUInt32BE(20) });
const PNG_SIG = "89504e470d0a1a0a";

test.describe("the logo in the header", () => {
  test("the name still reads as one word for screen readers, with a decorative mark and the marker swipe", async ({ page }) => {
    await page.goto("/");
    const brand = page.getByRole("banner").getByRole("link", { name: "TomCredora", exact: true });
    await expect(brand).toBeVisible();
    await expect(brand.locator("svg[aria-hidden]")).toHaveCount(1);
    await expect(brand.locator(".brand-hl")).toHaveText("Cred");
    expect((await brand.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await brand.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("fits every phone width with nothing pushed off screen", async ({ page }) => {
    for (const w of [320, 360, 390]) {
      await page.setViewportSize({ width: w, height: 700 });
      for (const path of ["/", "/quick", "/studio", "/signin"]) {
        await page.goto(path);
        const m = await page.evaluate(() => ({
          over: document.documentElement.scrollWidth - innerWidth,
          off: [...document.querySelectorAll("header a, header button")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length,
        }));
        expect(m, `${path} at ${w}px`).toEqual({ over: 0, off: 0 });
      }
    }
  });

  test("looks right in light and dark (screenshots are saved when LOGO_SHOTS_DIR is set)", async ({ page }) => {
    const dir = process.env.LOGO_SHOTS_DIR;
    if (dir) mkdirSync(dir, { recursive: true });
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const [name, w] of [["phone", 360], ["desk", 1280]] as const) {
        await page.setViewportSize({ width: w, height: 300 });
        await page.goto("/");
        const header = page.getByRole("banner");
        await expect(header).toBeVisible();
        if (dir) await header.screenshot({ path: `${dir}/nav-${name}-${scheme}.png` });
      }
    }
  });
});

test.describe("the icon files", () => {
  test("the app icon, phone icon and share card are PNGs of the right size", async ({ request }) => {
    for (const [path, w, h] of [["/icon", 512, 512], ["/apple-icon", 180, 180], ["/opengraph-image", 1200, 630]] as const) {
      const r = await request.get(path);
      expect(r.status(), path).toBe(200);
      expect(r.headers()["content-type"], path).toContain("image/png");
      expect(png(await r.body()), path).toEqual({ signature: PNG_SIG, w, h });
    }
  });

  test("the email logo is a 96px PNG served from the site, for the sign-in emails", async ({ request }) => {
    const r = await request.get("/email-logo.png");
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("image/png");
    const b = await r.body();
    expect(png(b)).toEqual({ signature: PNG_SIG, w: 96, h: 96 });
    expect(b.length).toBeLessThan(20_000); // loads at once, even on a slow phone
  });

  test("the browser-tab icon holds three sizes", async ({ request }) => {
    const r = await request.get("/favicon.ico");
    expect(r.status()).toBe(200);
    const b = await r.body();
    expect(b.readUInt16LE(0)).toBe(0); // reserved
    expect(b.readUInt16LE(2)).toBe(1); // type: icon
    const count = b.readUInt16LE(4);
    expect(count).toBe(3);
    expect([0, 1, 2].map((i) => b.readUInt8(6 + i * 16)).sort((x, y) => x - y)).toEqual([16, 32, 48]);
  });

  test("the home-screen manifest still points at the two icons", async ({ request }) => {
    const m = await (await request.get("/manifest.webmanifest")).json();
    expect(m.icons.map((i: { src: string }) => i.src).sort()).toEqual(["/apple-icon", "/icon"]);
  });
});
