# 03. History and changelog

Git history (newest first). Dates for the first phase come from the project memory notes.

| Commit | Date | What |
|---|---|---|
| `9b68f1b` | 2026-11-17/23 | CI: browser tests as two parallel jobs (desktop, mobile). **Committed locally, NOT pushed** (GitHub refused: token lacks `workflow` scope) |
| `ab1ef42` | 2026-11-17 | Upgrade Next.js 16.4.0 to 16.4.6, zod to 4.6.7 (audit step failed on critical Next advisories + zod memory advisory) |
| `eae72a9` | 2026-11-17 | CI: `typecheck` script now runs `next typegen` first (clean checkout had no `RouteContext`/`LayoutProps` types) |
| `b2204d6` | 2026-11-17 | Profile save bar + resume preview; content editor with AI rewrite; arrange sections from the result; sync timeout; lint fixes |
| `d36f465` | 2026-11-13 | Resume import, job link reader, page fit, bullet polish, cover letter, applications tracker; profile improvements |
| `c4ec010` | 2026-10-27 | Fix dead skip link on Quick and Profile, accept 2021-03 dates, keyword casing, singular confirm message |
| `b97148d` | 2026-10-27 | Say plainly when the sign-in service cannot be reached; tell apart rate limits and bad addresses |
| `17d4bb6` | 2026-10-27 | Create-account page (/signup) and Sign up button |
| `30531c4` | 2026-10-26 | Guide new users to sign in: how-it-works steps, Open Gmail shortcut, welcome-back, save prompts |
| `65beb82` | 2026-10-08..12 | First commit: ATS resume builder with profile, quick resume, sign-in and sync |

## Phase 1 (2026-10-08 to 2026-10-12): the product
- Workspace at /studio (3-pane editor for every section, undo/redo, multi-resume manager with import/export, shared data with guided mode).
- 13 then 23 original ATS-safe templates (Curve inspired by a CC BY CurVe CV preview; band/shaded designs Horizon/Tint/Atlas; Scholar, Standard, Sprint, Crimson, Vivid...). Custom-template editor (drag reorder, hide/rename, contact order, "My templates").
- All exports (HTML export pixel-identical to print). Idempotent, rate-limited tailor API. Gemini model fallback chain. Grounding + embellishment verifier with a persisted "please confirm" panel. BYOK key field.
- /quick one-screen flow (saved details, job description, template, confirm, create; live Gemini about 3 to 4s).
- /profile master data (tap to pick, 10 field families).
- Skill-gap rule: JD skills the user lacks are one-tap "I have this", never auto-added.
- Login + sync (Supabase), SEO pages, back-button-safe wizard (`/build?step=job`), never-lose-typing (`usePersistedText`, flush on focusout/beforeunload), privacy fix (placeholder contact when tailoring).
- Supabase project created and DB set up (2026-10-12). Deployed to Vercel (2026-10-12).
- Bugs found then: strict-schema reload data loss (now lenient), header button layout shift, inaccurate privacy copy, thumbnails rendering h1/h2.

## Phase 2 (2026-10-26/27): sign-in polish
Guidance for new users, /signup page, plain-language sign-in errors, dead skip link fix, `2021-03` date format accepted, proper keyword casing.

## Phase 3 (2026-11-11 to 11-13): five Quick features (commit d36f465, deployed 2026-11-13)
1. **Resume import** (paste, PDF, DOCX) into the profile. `/api/v1/import-file`, `lib/import/*`, `components/profile/ImportResume.tsx`.
2. **Page fit**: fit to 1 or 2 pages with a "what changed" list and undo (`lib/fit.ts`, `PageFit.tsx`).
3. **Job link reader** (`/api/v1/job-url`, SSRF safe) with a "check the text" step; pasting the job description always works. A JavaScript-only page (e.g. python.org/jobs) returns only a fallback notice.
4. **Per-bullet reword + cover letter** (`/api/v1/bullet`, `/api/v1/cover-letter`). Contact details never sent. Cover letter stored in `draft.letter` and synced.
5. **One resume per job + version history + Applications page** (/jobs). `Draft` gained `job`, `versions`, `letter`; all sync.
Also: mobile responsive fixes (header nav `flex-wrap`, About grid `grid-cols-1`), `serverExternalPackages`, `/build` perf budget 270 to 285KB, `.gitignore` secret patterns.
Live verification after deploy: all pages 200, PDF import works on Vercel serverless, SSRF block works, sync 401 when signed out, profile city/phone work on desktop and 390px phone, zero console errors.

## Phase 4 (2026-11-13 to 11-17): profile page overhaul (in commit d36f465 and b2204d6) - see file 04
City suggestions, country-code phone with auto code, hide middle name, optional title at top, link buttons that disappear once used, skills summary + 30-skill limit, required role city, scrolling degree dropdown, validation with messages and tooltips on every field, then the preview and the always-visible save bar.

## Phase 5 (2026-11-17): content editing and arranging (commit b2204d6)
- **"Edit and improve your content"** card on the /quick result (component `BulletPolish.tsx`): summary, each job point, each project line; by hand, one-tap (Shorter, Stronger verb, Add keyword), or "Ask the AI..." free text via the new `/api/v1/rewrite`.
- **"Arrange sections and change the look"** details on the /quick result (`DesignStep parts={["style"]}` which contains the section arrange editor).
- **Profile SaveBar**: sticky status at the bottom of /profile (see file 04). Bug fixed: `useProfile` never marked loaded data as saved, so the label said "Saving..." forever after a reload.
- **Sync resilience**: 20s timeout on sync fetch. (The owner reported console `net::ERR_TIMED_OUT` for `studio?_rsc=...` and `api/v1/sync`; the live site answered in under 1s from here, so it was their network; prefetch errors are harmless and prefetch was kept.)
- Quick page container got `w-full` (fixed a 51px sideways scroll at 320px when the arrange section was open).
- Lint fixes: `any` in `e2e/quick-extras.spec.ts`, a justified eslint-disable in `JobsPage.tsx`, an unused directive in `PageFit.tsx`.

## Phase 6 (2026-11-17 onward): CI repair (see file 07)
CI had failed on EVERY push since run #1. Causes found in order: (1) typecheck needs generated Next types, (2) `npm audit` failing on Next 16.4.0/zod, (3) the single job hit the 20-minute limit because the browser suite is about 800 tests on two screen sizes. Fixed with the three commits above; the last one cannot be pushed until the owner runs `gh auth refresh -h github.com -s workflow`.

## Test totals over time
Phase 1: 207 unit + about 193 e2e. 2026-11-13: 572 unit, 740 e2e passing. 2026-11-17: **578 unit passing (1 skipped)**, e2e about 800 across desktop + mobile (the full run is split in batches locally because of memory).
