import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOGO_FULL, LOGO_SIZE, LOGO_SMALL, logoSvg } from "@/lib/logo";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const token = (name: string, from = 0) => new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css.slice(from))?.[1] ?? "";

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("the logo drawing", () => {
  for (const [name, cut] of [["full", LOGO_FULL], ["small", LOGO_SMALL]] as const) {
    it(`the ${name} cut stays inside the square and has a tick`, () => {
      for (const l of cut.lines) {
        expect(l.x).toBeGreaterThanOrEqual(0);
        expect(l.x + l.w).toBeLessThanOrEqual(LOGO_SIZE);
        expect(l.y).toBeGreaterThanOrEqual(0);
        expect(l.y + l.h).toBeLessThanOrEqual(LOGO_SIZE);
      }
      const numbers = [...cut.dart.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
      expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...numbers)).toBeLessThanOrEqual(LOGO_SIZE);
      expect(cut.tick).toMatch(/^M[\d. ]+l[\d. -]+$/);
    });
  }

  it("renders a standalone SVG with the colours it is given and nothing remote", () => {
    const svg = logoSvg(LOGO_FULL, "#1f6f5c", "#f7f4ee", 40);
    expect(svg).toContain('width="40"');
    expect(svg).toContain("#1f6f5c");
    expect(svg).toContain("#f7f4ee");
    expect(svg).not.toMatch(/<script|<image|href=|url\(/);
  });

  it("has a simpler small cut for tiny sizes (fewer trail lines, a thicker tick)", () => {
    expect(LOGO_SMALL.lines.length).toBeLessThan(LOGO_FULL.lines.length);
    expect(LOGO_SMALL.tickWidth).toBeGreaterThan(LOGO_FULL.tickWidth);
  });
});

describe("the marker swipe behind Cred", () => {
  const darkAt = css.indexOf("prefers-color-scheme: dark");
  it("keeps the name readable on the highlight, light and dark (4.5:1 or better)", () => {
    const hlA = token("hl-a");
    const hlB = token("hl-b");
    const ink = token("ink");
    expect(hlA && hlB && ink).toBeTruthy();
    expect(contrast(ink, hlA)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink, hlB)).toBeGreaterThanOrEqual(4.5);
    // the dark values sit in the dark block that follows the light ones
    const dHlA = /prefers-color-scheme: dark\) \{ :root:not\(\[data-theme="light"\]\) \{ --hl-a:\s*(#[0-9a-fA-F]{6});\s*--hl-b:\s*(#[0-9a-fA-F]{6})/.exec(css);
    expect(dHlA).toBeTruthy();
    const darkInk = token("ink", darkAt);
    expect(contrast(darkInk, dHlA![1])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkInk, dHlA![2])).toBeGreaterThanOrEqual(4.5);
  });
});
