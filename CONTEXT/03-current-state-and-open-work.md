# 03 - Current state and open work (as of 2026-11-23)

## Git
- Branch `main`; `origin` = `https://github.com/tomeshdhongadehc-dot/TomCredora`. `origin/main` is `ab1ef42`; local is one commit ahead (`9b68f1b`, CI split into parallel desktop/mobile e2e jobs). Push is rejected until the GitHub token has the `workflow` scope.
- Two GitHub accounts are logged in to `gh` on the old PC. Run `gh auth switch --user tomeshdhongadehc-dot` before pushing (git user.name is a different account). On a new computer, log in again.
- Untracked: `docs/project-context/`, `CONTEXT/`. Working tree otherwise clean (verified by `git status -sb`).

## Live site
https://tomcredora.vercel.app serves the 2026-11-13 deploy (`d36f465`). NOT live: profile save bar + preview, "Edit and improve your content" with AI rewrite, arrange-sections panel on /quick, 20 s sync timeout, Next 16.4.6 / zod 4.6.7 security upgrade. The live site still runs Next 16.4.0 with known critical advisories, so deploying is the most valuable pending action. A `git push` does NOT deploy. `/api/v1/rewrite` has never run against real Gemini (only mocked e2e + unit tests with a fake provider).

## CI
Runs #1-#7 failed. Pushed fixes: typecheck types (`eae72a9`), dependency upgrade (`ab1ef42`); the last attempted run passed typecheck, lint, 578 unit tests, audit, secrets scan, playwright install, and was cancelled at the 20-min limit during e2e. Remaining: push `9b68f1b`, watch the run (`gh run list`, `gh run view <id> --log-failed`); expect possible real e2e failures on GitHub that never ran before.

## Last verified (2026-11-17)
Lint clean, typecheck clean, 578 unit tests, perf budgets pass, e2e desktop 537 pass, mobile pass in batches of 4 spec files, targeted e2e after the Next upgrade 326/326, account tests 34/34, fresh-clone `npm ci` + typecheck + lint + unit + audit + build + secrets scan all green. Nothing was re-run for this pack.

## Open to-do (priority order)
1. **Owner action:** `gh auth refresh -h github.com -s workflow` (in Claude Code type `! gh auth refresh -h github.com -s workflow`, approve in the browser). Then push `9b68f1b` and watch CI to green.
2. **Deploy** only when the owner asks in that message: `npx vercel deploy --prod --yes` (run again if the first attempt aborts on the Next upgrade notice). Then verify live (checklist in file 05), including a real-AI try of tailor, "Ask the AI", cover letter, bullet polish, /jobs and real email sign-in sync.
3. **Supabase Site URL**: set to `https://tomcredora.vercel.app`; redirect URLs `https://tomcredora.vercel.app/signin` and `http://localhost:3200/signin` (fixes confirm link going to localhost:3000/login). Owner has not confirmed; then test a real sign-up email through the Gmail SMTP sender.
4. **Google sign-in**: owner finishes Google Cloud OAuth client + enables provider in Supabase and says "done"; then set `NEXT_PUBLIC_AUTH_GOOGLE=1` in Vercel and redeploy.
5. **Rotate the Supabase DB password** (it was pasted in chat once; owner told to rotate; not confirmed).
6. **Upstash Redis** for shared rate limits and idempotency (not created; limits are per serverless instance until then).
7. **Domain** `tomcredora.com` (not bought as far as known), then update `NEXT_PUBLIC_SITE_URL`, Supabase redirect URLs, redeploy.
8. Optional: connect Vercel to GitHub for auto-deploy (owner decision).
9. Optional ideas raised, not done: section ordering inside the /profile preview; more ATS-safe LaTeX templates (question to owner never answered); nonce-based CSP; transactional email provider (Resend/Brevo) if volume exceeds Gmail limits (~500/day).
10. The Next CLI repeatedly asks "run the 'security' upgrade in a separate git worktree?"; the owner never answered; dependencies were upgraded manually. Ask at most once more.

## Known limits
Gemini free tier ~20 req/day/model; job link reader cannot read JavaScript-only pages; full local e2e needs batching on a 14 GB Windows PC; Next dev overlay/prefetch errors on bad networks are noise, not app bugs.

## Quick resume checklist in a new session
`cd` into the repo, `git status -sb`, `git log --oneline -5`, `gh auth status`, `npm install`, create `.env.local`, `npm run check` (typecheck + lint + unit), read the owner's newest message, then `04-user-preferences-and-conventions.md`.
