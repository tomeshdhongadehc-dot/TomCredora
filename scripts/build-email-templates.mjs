/**
 * Writes the sign-in emails to supabase/email-templates/ (the files you paste into the Supabase dashboard).
 * Run: npm run email:build. The source of truth is src/lib/email/auth-emails.ts; a test fails if these files are stale.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AUTH_EMAIL_FILES, renderAuthEmail } from "../src/lib/email/auth-emails.ts";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "email-templates");
mkdirSync(out, { recursive: true });
for (const kind of Object.keys(AUTH_EMAIL_FILES)) {
  const { subject, html } = renderAuthEmail(kind);
  writeFileSync(join(out, AUTH_EMAIL_FILES[kind]), html);
  console.log(`${AUTH_EMAIL_FILES[kind]}  subject: ${subject}`);
}
