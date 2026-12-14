/**
 * Draws public/email-logo.png (96 x 96, shown at 48 x 48 for sharp screens) from the logo data in src/lib/logo.ts.
 * Email apps cannot show SVG, so the sign-in emails link to this PNG on the site: https://tomcredora.vercel.app/email-logo.png
 * Run: npm run email:logo (then npm run email:build if the email markup changed).
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { LOGO_FULL, logoSvg } from "../src/lib/logo.ts";

const PX = 96;
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
await page.setViewportSize({ width: PX, height: PX });
await page.setContent(`<body style="margin:0;background:transparent">${logoSvg(LOGO_FULL, "#1f6f5c", "#f7f4ee", PX)}</body>`);
const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: PX, height: PX } });
await browser.close();
writeFileSync(join(root, "public", "email-logo.png"), png);
console.log(`public/email-logo.png written: ${PX}x${PX}, ${png.length} bytes`);
