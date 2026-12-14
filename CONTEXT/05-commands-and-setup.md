# 05 - Commands and setup

## Setup
```bash
npm install
cp .env.example .env.local      # then add values yourself; never paste secrets into chat
npm run dev                     # http://localhost:3200 (port is fixed)
```
Without a Gemini key everything works except AI features (a clear message is shown).

## Environment variable NAMES (values only in `.env.local`, Vercel, Supabase dashboard, owner's secrets file)
| Name | Scope | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | server | Gemini for tailor/bullet/rewrite/cover letter (free key from Google AI Studio) |
| `GEMINI_MODEL`, `GEMINI_MODEL_TIMEOUT_MS` | optional | override fallback chain / per-model timeout (default 12 s) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public (anon key is public by design) | accounts + sync; real values never in `.env.example` (a test enforces) |
| `NEXT_PUBLIC_SITE_URL` | public | sitemap, canonicals, share cards; currently the vercel.app address, no trailing slash |
| `NEXT_PUBLIC_CONTACT_EMAIL` | public | shown on Privacy/Terms |
| `NEXT_PUBLIC_AUTH_GOOGLE` | public | `1` shows "Continue with Google" (not set yet) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | server | shared rate limits + idempotency (not set up yet) |
| `AUTH_MODE`, `NEXT_PUBLIC_AUTH_MODE` | tests | `mock` fake sign-in; refused in production |
| `TAILOR_RATE_PER_MIN/_PER_DAY`, `BULLET_RATE_*`, `COVER_RATE_*`, `REWRITE_RATE_*` | optional | per-IP limits |
| `NEXT_DIST_DIR` | tests | `.next-test` so test server and app can run together |
Vercel production has: GEMINI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (added with `--type config --value` because the CLI refuses NEXT_PUBLIC_ credentials otherwise), NEXT_PUBLIC_CONTACT_EMAIL, NEXT_PUBLIC_SITE_URL. Vercel: team `tomesh-hc`, project `tomcredora`, region `hnd1`, production alias public.

## npm scripts
| Command | What |
|---|---|
| `npm run dev` / `build` / `start` | app on port 3200 |
| `npm run typecheck` | `next typegen && tsc --noEmit` (typegen required for `RouteContext`/`LayoutProps` types) |
| `npm run lint` | eslint (0 errors, 0 warnings on 2026-11-17) |
| `npm test` | vitest, 578 pass + 1 skipped |
| `npm run check` | typecheck + lint + test |
| `npm run test:e2e` | Playwright, projects `desktop` and `mobile` (Pixel 7), ~800 tests |
| `npm run perf` | builds and checks size/LCP/CLS budgets (first run aborts on the Next upgrade notice; re-run) |
| `npm run tex:check` | compiles every template's LaTeX on real pdfLaTeX (26/26) |
| `npm run db:check` | generate/validate `supabase/setup.sql` |
| `npm run evals` | live Gemini evals (uses the real key) |

## Playwright on Windows
- Test server: port **3201**, env `NEXT_DIST_DIR=.next-test AUTH_MODE=mock NEXT_PUBLIC_AUTH_MODE=mock GEMINI_API_KEY= TAILOR_RATE_PER_MIN=1000 TAILOR_RATE_PER_DAY=100000` (also in `playwright.config.ts` webServer with `reuseExistingServer`). Delete `.next-test` after dependency upgrades.
- Run: `PORT=3201 npx playwright test <files> --workers=1 --reporter=line`; mobile: `--project=mobile`.
- **Never run two Playwright runs at once** (false failures). Full suite in one process crashed workers (exit code 3221225794) when memory was low (~3 GB free of 14 GB): run the mobile project in batches of 4 spec files.
- `getByLabel` is substring matching: keep listbox aria-labels free of field-label words (hence "Places", "Qualifications").
- Test fixtures: `SAMPLE_RESUME` ("Asha Rao", example.com address); helpers `fresh(page)`, `mockTailor(page)`; /quick button "Load example profile" differs from /profile "Load example".

## CI (`.github/workflows/ci.yml`)
Job `verify` (20 min): checkout, Node 24 + npm cache, `npm ci`, typecheck, lint, test, `npm audit --omit=dev --audit-level=high`, build + scan `.next/static` for key patterns. Job `e2e` (40 min, matrix desktop/mobile, fail-fast false): `npx playwright install --with-deps chromium`, run project, upload traces on failure. A local build bakes the public Supabase anon key into the bundle, so the "secret" scan can flag it locally; CI has no `.env.local` and is clean. `npm ci` reports 7 moderate dev-only vulnerabilities (eslint-config-next chain), hence `--omit=dev`.

## Deploy checklist
1. `npm run check`, e2e batches (or CI green). 2. Commit; `gh auth switch --user tomeshdhongadehc-dot`; `git push origin main`. 3. Only when asked: `npx vercel deploy --prod --yes` (2-4 min; re-run if first attempt aborts). 4. Verify live: pages 200 (`/ /quick /profile /jobs /studio /signin`), PDF import (POST generated PDF to `/api/v1/import-file` with an `origin` header), SSRF refusal (`/api/v1/job-url` with a private address returns 400 `link_blocked`), `/api/v1/sync` 401 when signed out, profile city/phone, console clean. 5. Check freshness with the `Age` header on `/`.

## Infrastructure notes
- Supabase (Tokyo): auth URL configuration must hold the production Site URL + redirect URLs `.../signin`; custom SMTP via a dedicated Gmail sender (host smtp.gmail.com, port 465, App Password entered by the owner in Supabase), hourly email limit 50. Setup SQL: `supabase/setup.sql` (migrations 0001, 0002).
- Domain, Upstash, Google OAuth, Vercel-GitHub link: not done (see file 03).
- Details with identifiers: `docs/project-context/06-infrastructure-and-accounts.md`.
