/**
 * The age and terms confirmation shown before a sign-in email (or Google sign-in) is sent.
 * Only a time and a version are kept, on the new account: no birth date, nothing else about the person.
 */

/** Change this when the Terms change in a way people must accept again. */
export const TERMS_VERSION = "2026-12";

/** Youngest age allowed to make an account. */
export const MIN_AGE = 18;

export interface AgeConsent {
  /** ISO time the box was ticked */
  adultConfirmedAt: string;
  termsVersion: string;
}

export const newConsent = (now: Date = new Date()): AgeConsent => ({ adultConfirmedAt: now.toISOString(), termsVersion: TERMS_VERSION });

/** The shape stored on the Supabase user (user_metadata). Only used when the account is first created. */
export const consentMetadata = (c: AgeConsent): { adult_confirmed_at: string; terms_version: string } => ({
  adult_confirmed_at: c.adultConfirmedAt,
  terms_version: c.termsVersion,
});

export const CONSENT_REQUIRED = `Please confirm you are ${MIN_AGE} or older and agree to the Terms to continue.`;
