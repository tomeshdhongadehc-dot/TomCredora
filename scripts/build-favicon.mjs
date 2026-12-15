/**
 * Draws src/app/favicon.ico (16, 32 and 48 px) from the logo data in src/lib/logo.ts, using the simple "small" cut.
 * Run: npm run logo:favicon. Uses the Chromium that Playwright already installs; the ICO holds PNG images.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { LOGO_SMALL, logoSvg } from "../src/lib/logo.ts";

const SIZES = [16, 32, 48];
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const pngs = [];
for (const px of SIZES) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<body style="margin:0;background:transparent">${logoSvg(LOGO_SMALL, "#1f6f5c", "#f7f4ee", px)}</body>`);
  pngs.push(await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: px, height: px } }));
}
await browser.close();

const head = Buffer.alloc(6);
head.writeUInt16LE(1, 2); // type: icon
head.writeUInt16LE(SIZES.length, 4);
const dir = Buffer.alloc(16 * SIZES.length);
let offset = 6 + dir.length;
SIZES.forEach((px, i) => {
  const e = i * 16;
  dir.writeUInt8(px, e); // width
  dir.writeUInt8(px, e + 1); // height
  dir.writeUInt16LE(1, e + 4); // colour planes
  dir.writeUInt16LE(32, e + 6); // bits per pixel
  dir.writeUInt32LE(pngs[i].length, e + 8);
  dir.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
writeFileSync(join(root, "src", "app", "favicon.ico"), Buffer.concat([head, dir, ...pngs]));
console.log(`favicon.ico written: ${SIZES.join(", ")} px, ${offset} bytes`);
