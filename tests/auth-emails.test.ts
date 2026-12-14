import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AUTH_EMAIL_FILES, EMAIL_COLORS, renderAuthEmail, type AuthEmailKind } from "@/lib/email/auth-emails";

const KINDS = Object.keys(AUTH_EMAIL_FILES) as AuthEmailKind[];

/** WCAG contrast ratio between two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(KINDS)("the %s email", (kind) => {
  const { subject, html } = renderAuthEmail(kind);

  it("has the link in the button and again as plain text, and shows who it was sent to", () => {
    // the button and the fallback open our own confirmation page, never Supabase's verify address
    expect(html.split("{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email").length - 1).toBeGreaterThanOrEqual(3); // button href, fallback href, fallback text
    expect(html).not.toContain("{{ .ConfirmationURL }}");
    expect(html).toContain("{{ .Email }}");
    expect(html).toContain('href="{{ .SiteURL }}/terms"');
    expect(html).toContain('href="{{ .SiteURL }}/privacy"');
  });

  it("tells people about the 18+ tick on the next page, and has the safety line", () => {
    expect(html).toContain("you will see a box to tick");
    expect(html).toContain("confirms that you are 18 or older");
    expect(html).toContain("I confirm that I am 18 or older and agree to the Terms.");
    expect(html).toContain("You tick the real one on our page.");
    expect(html).not.toMatch(/<input|<form/i); // a real box cannot work in email, so it is only a picture
    expect(html).toContain("Did not ask for this?");
    expect(html).toContain("never ask for a password");
  });

  it("is plain, strict email HTML: a language, a title, a hidden preview line, no scripts, images or remote files", () => {
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain('<html lang="en"');
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/display:none;max-height:0/);
    for (const bad of ["<script", "<link", "@import", "url(", "<iframe", "javascript:"]) expect(html).not.toContain(bad);
    // the one picture is the logo, from the site itself, with its size set and nothing around it that scripts could use
    const imgs = html.match(/<img[^>]*>/g) ?? [];
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toContain('src="{{ .SiteURL }}/email-logo.png"');
    expect(imgs[0]).toMatch(/width="40"/);
    expect(imgs[0]).toMatch(/height="40"/);
    expect(imgs[0]).toMatch(/alt=""/); // decorative: the name is written next to it, so nothing is lost when images are blocked
    expect(html).toContain(">TomCredora</td>");
    expect(html).not.toMatch(/\bhttp:\/\//);
    expect(html).toContain("prefers-color-scheme: dark");
  });

  it("has no emoji and no long dashes, and stays far below the size where Gmail cuts a message off", () => {
    expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(html).not.toMatch(/[–—]/);
    expect(Buffer.byteLength(html)).toBeLessThan(30_000);
    expect(subject).not.toMatch(/[–—]|\p{Extended_Pictographic}/u);
    expect(subject.length).toBeLessThanOrEqual(60);
  });

  it("matches the committed file that gets pasted into Supabase (run npm run email:build if this fails)", () => {
    expect(readFileSync(new URL(`../supabase/email-templates/${AUTH_EMAIL_FILES[kind]}`, import.meta.url), "utf8")).toBe(html);
  });
});

describe("the email colours", () => {
  const C = EMAIL_COLORS;
  it("are readable in light mode (4.5:1 or better for text)", () => {
    expect(contrast(C.ink, C.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.muted, C.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.muted, C.page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.accent, C.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.accentInk, C.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.ink, C.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(C.accent, C.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it("are readable in dark mode too", () => {
    const D = C.dark;
    expect(contrast(D.ink, D.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(D.muted, D.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(D.muted, D.page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(D.accent, D.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(D.accentInk, D.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(D.ink, D.accentSoft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(D.accent, D.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });
});
