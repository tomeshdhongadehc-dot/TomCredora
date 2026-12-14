# 06. Infrastructure and accounts

**No secret values are written here, only names and where they live.** Real values: `.env.local` (git-ignored), Vercel environment variables, Supabase dashboard, and the owner's file `STUDY\Secrets.txt.txt` (outside the repo).

## Environment variables
| Name | Where | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | server only (Vercel prod + `.env.local`) | Gemini for tailor/bullet/rewrite/cover letter |
| `GEMINI_MODEL`, `GEMINI_MODEL_TIMEOUT_MS` | optional | override the fallback chain / per-model timeout (default 12s) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | server only | shared rate limits + idempotency. **Not set up yet** (limits are per server instance until then) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public (anon key is public by design) | accounts + sync. Real values only in `.env.local` and Vercel, never in `.env.example` (a test enforces this) |
| `NEXT_PUBLIC_SITE_URL` | public | sitemap, canonicals, share cards. Currently `https://tomcredora.vercel.app` (no trailing slash) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | public | shown on Privacy/Terms |
| `NEXT_PUBLIC_AUTH_GOOGLE` | public | set to `1` to show "Continue with Google". **Not set yet** (waiting for Google setup) |
| `AUTH_MODE`, `NEXT_PUBLIC_AUTH_MODE` | tests only | `mock` fake sign-in for Playwright; refused in production |
| `TAILOR_RATE_PER_MIN/_PER_DAY`, `BULLET_...`, `COVER_...`, `REWRITE_...` | optional | per-IP limits (defaults in file 02). Tests set tailor limits to 1000 / 100000 |
| `NEXT_DIST_DIR` | tests | `.next-test` so the test server and the app can run together |
`vercel link` once wrote a short-lived `VERCEL_OIDC_TOKEN` into `.env.local` (ignore it, never upload it; `.vercelignore` excludes `.env*`).

## Vercel
- Team `tomesh-hc`, project `tomcredora`, region `hnd1`. **Not connected to GitHub: a `git push` does NOT deploy.** Deploy manually: `npx vercel deploy --prod --yes` (takes about 2 to 4 minutes, prints "Aliased https://tomcredora.vercel.app"). The first run each time prints a Next upgrade notice that aborts it; run the same command again.
- Production variables set: GEMINI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (added with `--type config --value`, because the CLI refuses NEXT_PUBLIC_ credentials otherwise), NEXT_PUBLIC_CONTACT_EMAIL, NEXT_PUBLIC_SITE_URL.
- Deployment protection covers only per-deployment URLs; the production alias is public.
- A harness safety classifier blocks `vercel deploy --prod` unless the owner asks for the deploy in the same message ("push that make it visible in vercel" worked). Do not work around it.
- Domain: `tomcredora.com` not bought yet. When bought: `vercel domains add tomcredora.com`, set `NEXT_PUBLIC_SITE_URL=https://tomcredora.com`, add it to Supabase redirect URLs, redeploy.
- Last deploy: 2026-11-13 (commit d36f465). **Everything since then is NOT live** (see file 10).

## Supabase
- Project ref `axaqznjlwgbnrgmtcgfv` (Tokyo). `supabase/setup.sql` applied (generate/check with `npm run db:check`). Tables `user_data`, `resumes`, `ai_usage` with RLS. 34 security checks passed on the real DB (rolled back) and on a throwaway Docker Postgres.
- **The DB password was pasted in chat once and used once: the owner was told to rotate it (still to be confirmed). Never store or print it.**
- The app always returns users to `${location.origin}/signin`. Auth, URL configuration must have: Site URL = the production address, and Redirect URLs `https://tomcredora.vercel.app/signin`, `http://localhost:3200/signin` (and later the real domain).
- **Open issue the owner reported:** clicking the confirm-email link went to `http://localhost:3000/login`. Cause: Supabase Site URL still the default. Fix: set Site URL to `https://tomcredora.vercel.app` and add the redirect URLs above. Owner has not confirmed it is fixed.
- Email sending: Supabase's built-in sender is limited to a few emails per hour, so custom SMTP was configured with a dedicated Gmail account:
  - Sender `tomcredora.help@gmail.com`, host `smtp.gmail.com`, port `465`, password = a Gmail **App Password** (needs 2-step verification; the owner entered it directly in Supabase; never paste it in chat).
  - Supabase "emails per hour" limit set to 50 (Gmail itself allows about 500/day and cannot be raised; a transactional email service like Resend/Brevo is the next step if volume grows).
  - The owner asked whether to use one general Gmail for all projects (portfolio etc.) or one per project: a dedicated address per product (or a custom domain mailbox) is cleaner; they created `tomcredora.help@gmail.com`.
- Google sign-in (optional): needs a Google Cloud OAuth client (web app) whose redirect is the Supabase callback URL, then enable the Google provider in Supabase with the client id and secret (entered directly in Supabase, never in chat), then set `NEXT_PUBLIC_AUTH_GOOGLE=1` in Vercel and redeploy. The owner was walked through the steps and was to reply "done"; **not confirmed yet**.

## Upstash Redis
Free account needed for shared rate limits and idempotency. Not created yet. Until then limits are per Vercel instance and protect little.

## Gemini
Free key from aistudio.google.com/apikey is in `.env.local` and Vercel. Free tier is about 20 requests per day per model; models get retired (gemini-2.5-* returns 404 for new keys). Users can paste their own key in the UI.

## GitHub
Repo `tomeshdhongadehc-dot/TomCredora` (branch `main`). Two accounts are logged in to `gh`; use `gh auth switch --user tomeshdhongadehc-dot` before pushing. The `gh` token has scopes `gist, read:org, repo` and **lacks `workflow`**, so pushing a change to `.github/workflows/*` is rejected. Fix (owner runs it): `gh auth refresh -h github.com -s workflow` and approve in the browser. Actions workflow `CI` (file 07).

## Tooling on the PC
Windows 11. Shell: Git Bash (POSIX) and PowerShell. Node >= 20.9 (CI uses 24). Chrome with the Claude-in-Chrome extension; several browsers can be connected, the session must ask which one to use (`select_browser`) and never guess. Next.js shows an upgrade/security notice that aborts the FIRST build/dev command each time; retry the same command.
