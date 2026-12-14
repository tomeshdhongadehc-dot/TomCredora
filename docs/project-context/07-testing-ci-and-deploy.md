# 07. Testing, CI and deploy

## Commands
| Command | What |
|---|---|
| `npm run dev` | app on port 3200 |
| `npm run typecheck` | `next typegen && tsc --noEmit` (typegen is required: it creates `RouteContext`/`LayoutProps`) |
| `npm run lint` | eslint (must be clean: 0 errors, 0 warnings was the state on 2026-11-17) |
| `npm test` | vitest, **578 passing, 1 skipped** (47 files) |
| `npm run check` | typecheck + lint + test |
| `npm run test:e2e` | Playwright, projects `desktop` (Desktop Chrome) and `mobile` (Pixel 7), about 800 tests in 30 spec files |
| `npm run perf` | builds and checks page-size/LCP/CLS budgets (all PASS on 2026-11-17). First run is aborted by the Next upgrade notice: re-run |
| `npm run tex:check` | compiles every template's LaTeX on real pdfLaTeX (26/26) |
| `npm run db:check` | generates `supabase/setup.sql` and validates it |
| `npm run evals` | live Gemini evals (uses the real key) |

## Running Playwright on this PC (important)
- Tests use their own server on **port 3201** with env `NEXT_DIST_DIR=.next-test AUTH_MODE=mock NEXT_PUBLIC_AUTH_MODE=mock GEMINI_API_KEY= TAILOR_RATE_PER_MIN=1000 TAILOR_RATE_PER_DAY=100000` (also set in `playwright.config.ts` `webServer`, `reuseExistingServer: true`).
- A restart-loop script `/tmp/serve.sh` (Git Bash) was used: `cd <repo>; export <env above>; while true; do npx next dev -p 3201; sleep 1; done`. It lives in `/tmp` and may be gone in a new session; recreate it, or just let Playwright start the server.
- Run with `PORT=3201 npx playwright test <files> --workers=1 --reporter=line`.
- **Never run two Playwright runs at once** (load causes false failures; this happened again on 2026-11-17 when two copies of a batch script ran together).
- **Windows memory:** the full suite in one process crashed workers (`worker process exited unexpectedly (code=3221225794)`, 253 phone-project tests) when memory ran low (about 3 GB free of 14 GB). Run the phone project in batches of 4 spec files (`--project=mobile`), all passed that way. A background task may also be killed by the system on memory pressure; do not restart it without being asked.
- AI routes are mocked in e2e with `page.route("**/api/v1/...")`. The real AI is exercised by `npm run evals` only.
- Axe accessibility scans exist for profile (light + dark), quick-extras, design steps, signin, etc.
- Tests that check `getByLabel` use substring matching: keep aria-labels of listboxes free of field-label words.

## Test conventions and helpers
SAMPLE_RESUME is "Asha Rao" (asha.rao@example.com, +91 98765 43210, Bengaluru; 2 roles, 3 points on the first job). e2e helpers: `fresh(page)` clears localStorage/sessionStorage and reloads; `mockTailor(page)` returns the profile as the result; the example profile button on /quick is "Load example profile". The profile page's "Load example" is a different button. A mocked tailor result must include a summary if a test needs one (the profile's own summary is empty by design).

## CI (GitHub Actions, `.github/workflows/ci.yml`)
Triggers: pull_request, push to main. Current (local, unpushed) design:
- Job `verify` (20 min): checkout, setup-node 24 with npm cache, `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm audit --omit=dev --audit-level=high`, then build + secrets scan of `.next/static` for `AIza[0-9A-Za-z_-]{35}`, `sk-[A-Za-z0-9]{20,}`, `eyJhbGciOi[A-Za-z0-9._-]{40,}`.
- Job `e2e` (40 min, matrix `project: [desktop, mobile]`, `fail-fast: false`): npm ci, `npx playwright install --with-deps chromium`, `npx playwright test --project=${{ matrix.project }}`, upload `test-results` as `playwright-traces-<project>` on failure.
- **Pushed so far:** the typecheck fix (eae72a9) and the dependency upgrade (ab1ef42). **Not pushed:** the job split (9b68f1b) because GitHub rejected the push (token lacks `workflow` scope).
- History: runs #1 to #7 all failed. Only the log of run #7 was read: it failed at typecheck (earlier runs very likely the same cause, not individually verified). After the typecheck fix, run 44090824958 passed typecheck, lint, 578 unit tests, audit, secrets scan, playwright install, then was **cancelled at the 20-minute job limit** while running the e2e suite (about 18 minutes of tests). That is why the job split exists.
- Verified locally in a fresh clone (`git clone` + `npm ci`): typecheck, lint, unit, audit (0 vulnerabilities), build and the CI-style secrets scan (clean) all pass. If e2e in CI shows real failures after the split, fetch with `gh run view <id> --log-failed`.
- Why a local build may print a "secret": `.env.local` bakes the PUBLIC Supabase anon key (`eyJhbGciOi...` role `anon`) into the client bundle. CI has no `.env.local`, so it is clean there.

## Dependency/security state
2026-11-17: Next.js 16.4.6 and zod 4.6.7 (`npm audit --omit=dev` = 0 vulnerabilities). Before: Next 16.4.0 had critical advisories (RCE in image optimization with SVG and in `use cache`, DoS with Server Actions, info disclosure) and zod < 4.6.6 had a memory-exhaustion advisory. `npm ci` still reports 7 moderate dev-only vulnerabilities (the eslint-config-next chain); the CI comment says they have no non-breaking fix, hence `--omit=dev`. The build prints "Your version of Next.js is affected by a known security vulnerability" notices from the Next CLI; it appears even on patched versions in some runs: re-check with `npm audit`. The Next CLI also asks (once per task) "Would you like me to run the 'security' upgrade in the background in a separate Git worktree?" The owner has not answered; the audit-clean upgrade was done manually instead.

## Deploy checklist
1. `npm run check`, then the e2e batches (or CI green).
2. Commit, `gh auth switch --user tomeshdhongadehc-dot`, `git push origin main`.
3. Only when the owner asks: `npx vercel deploy --prod --yes` (rerun if it prints the upgrade notice first).
4. Verify live: pages 200 (`/ /quick /profile /jobs /studio /signin`), PDF import (POST a generated PDF to `/api/v1/import-file` with an `origin` header), SSRF refusal (`/api/v1/job-url` with `https://169.254.169.254/...` returns 400 `link_blocked`), `/api/v1/sync` returns 401 signed out, profile city/phone work, console clean (Playwright script collecting `console` errors and `requestfailed`).
5. A `git push` alone does not change the live site. Check freshness with the `Age` response header on `/`.
