import { describe, expect, it } from "vitest";
import { CONSENT_REQUIRED, MIN_AGE, TERMS_VERSION, consentMetadata, newConsent } from "@/lib/auth/consent";

describe("the 18+ confirmation record", () => {
  it("keeps only a time and the terms version, never a date of birth", () => {
    const c = newConsent(new Date("2026-12-14T08:30:00.000Z"));
    expect(c).toEqual({ adultConfirmedAt: "2026-12-14T08:30:00.000Z", termsVersion: TERMS_VERSION });
    expect(Object.keys(c).sort()).toEqual(["adultConfirmedAt", "termsVersion"]);
  });

  it("is stored on the account under plain snake_case names", () => {
    expect(consentMetadata(newConsent(new Date("2026-01-02T03:04:05.000Z")))).toEqual({ adult_confirmed_at: "2026-01-02T03:04:05.000Z", terms_version: TERMS_VERSION });
  });

  it("uses the real current time when none is given", () => {
    const before = Date.now();
    const t = Date.parse(newConsent().adultConfirmedAt);
    expect(t).toBeGreaterThanOrEqual(before);
    expect(t).toBeLessThanOrEqual(Date.now());
  });

  it("asks for 18 and the message names it", () => {
    expect(MIN_AGE).toBe(18);
    expect(CONSENT_REQUIRED).toContain("18 or older");
    expect(TERMS_VERSION).toMatch(/^\d{4}-\d{2}$/);
  });
});
