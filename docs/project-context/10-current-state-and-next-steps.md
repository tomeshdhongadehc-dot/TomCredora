# 10. Current state and next steps (as of 2026-11-23)

## Git
- Branch `main`. `origin/main` is at `ab1ef42`. Local `main` is **one commit ahead**: `9b68f1b` "CI: run the browser tests as two parallel jobs". It cannot be pushed until the GitHub token gets the `workflow` scope.
- This folder (`docs/project-context/`) was created after that and is **uncommitted** unless a later commit says otherwise (check `git status`).
- Working tree was clean before this folder was added.

## Live site
- https://tomcredora.vercel.app runs the deploy of **2026-11-13 (commit d36f465)**. NOT live yet: the profile save bar and resume preview, the "Edit and improve your content" card with AI rewrite, "Arrange sections and change the look" on /quick, the sync 20s timeout, the Next.js 16.4.6 / zod 4.6.7 security upgrade. A push does not deploy; the owner must ask for `npx vercel deploy --prod --yes`.
- The live site still runs the old Next.js (16.4.0) with the known critical advisories until redeployed. Deploying is the most important pending action for security.
- `/api/v1/rewrite` has never run against real Gemini (only mocked tests + unit tests with a fake provider).

## CI
All runs #1 to #7 are failed. Fixes pushed: typecheck types, dependency upgrade (audit clean). Remaining: push the split of e2e into two jobs (needs `gh auth refresh -h github.com -s workflow`, owner action), then watch the run (`gh run list`, `gh run view <id>`). Expect possible further e2e failures on GitHub that never ran before; fix from the logs. The last attempted run passed everything up to the e2e step.

## Verified on 2026-11-17 (before the commits above)
Lint clean, typecheck clean, 578 unit tests, perf budgets PASS, e2e desktop full pass (537), e2e mobile pass in batches of 4 spec files (a few flaky failures from running two scripts at once all passed rerun alone), targeted e2e after the Next upgrade 326/326, account tests 34/34, fresh-clone `npm ci` + typecheck + lint + unit + audit + build + secrets scan all green.

## Open to-do list (priority order)
1. **Owner:** run `gh auth refresh -h github.com -s workflow` (type `! gh auth refresh -h github.com -s workflow` in the Claude prompt and approve in the browser). Then push `9b68f1b` and watch CI to green.
2. **Deploy** to production when the owner asks, then verify live (checklist in file 07), including a real-AI try of tailoring, "Ask the AI", cover letter, bullet polish and /jobs, and account sync with a real email sign-in.
3. **Supabase Site URL fix** (confirm-email link went to `http://localhost:3000/login`): set Site URL `https://tomcredora.vercel.app`, redirect URLs `https://tomcredora.vercel.app/signin` and `http://localhost:3200/signin`. Owner to confirm; then test a real sign-up email through the Gmail SMTP sender.
4. **Google sign-in:** owner finishes the Google Cloud OAuth client + enables the provider in Supabase and says "done"; then set `NEXT_PUBLIC_AUTH_GOOGLE=1` in Vercel and redeploy.
5. **Rotate the Supabase DB password** (it was exposed in chat once). Owner action.
6. **Upstash Redis** for shared rate limits (not created).
7. **Domain** `tomcredora.com` (not bought), then switch `NEXT_PUBLIC_SITE_URL`, Supabase redirect URLs, redeploy.
8. Optional: connect Vercel to GitHub so pushes deploy automatically (would remove the manual step; owner decision).
9. Optional ideas raised and not done: ordering sections inside the /profile preview (currently only in /quick result and /studio); a LaTeX-templates question to the owner was never answered; nonce-based CSP; a transactional email provider if sign-in volume grows beyond Gmail limits.
10. The Next.js "security upgrade in a worktree" question was never answered (dependencies were upgraded manually).

## Known limits and caveats
- Sign-in emails: Gmail about 500/day via Supabase custom SMTP; Supabase hourly limit set to 50.
- Gemini free tier about 20 requests per day per model.
- Job link reader cannot read JavaScript-only pages.
- Local full e2e needs batching on this PC (memory).
- Next.js dev overlay and prefetch errors on bad networks produce console noise that is not an app bug.

## How to resume quickly in a new session
1. `cd C:\Users\HC_User\Desktop\p\STUDY\Auto_Resu_Builder`, `git status -sb`, `git log --oneline -5`, `gh run list --limit 3` (after `gh auth switch --user tomeshdhongadehc-dot`).
2. `npm run check` (typecheck + lint + unit).
3. Read the owner's newest message, then file 09, then act.
