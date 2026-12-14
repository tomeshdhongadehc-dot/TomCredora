# 02. Architecture

## Stack
Next.js 16.4.6 (App Router, Turbopack for dev and prod), React 19.3, TypeScript, Tailwind 4, zod 4 (all validation), Vitest (unit), Playwright + axe (browser, accessibility), Gemini via `@google/genai`, optional Supabase (auth + one table of user snapshots) and Upstash Redis (shared rate limits + idempotency), deployed on Vercel (region `hnd1`).

`next.config.ts` has `serverExternalPackages: ["pdf-parse", "@napi-rs/canvas", "pdfjs-dist"]`. **Do not remove**: without it the PDF import route crashes the bundler.

`vercel.json`: `{"framework":"nextjs","regions":["hnd1"]}`. `tests/deploy-config.test.ts` and `tests/env-example.test.ts` guard config (for example the real Supabase URL/anon key must never be in `.env.example`).

## Pages (src/app)
`/` landing, `/quick`, `/profile`, `/studio`, `/build`, `/jobs`, `/signin`, `/signup`, `/privacy`, `/terms`, `/ats-resume-templates`, `/guides/ats-friendly-resume`, `/guides/tailor-resume-to-job-description`, plus robots, sitemap, manifest, OG image, icons, 404. Tool pages (quick, profile, studio, build, jobs, signin, signup) are `noindex`. Each public page sets its own canonical (a root-layout canonical is inherited by every page: that bug was hit).

## API routes (src/app/api/v1, all `runtime = "nodejs"`)
| Route | Purpose | Handler | Limits (per client IP) |
|---|---|---|---|
| `POST /tailor` | Tailor the resume to a job description with Gemini | `lib/api/tailor-handler.ts`, `lib/ai/tailor.ts` | `TAILOR_RATE_PER_MIN` 6, `TAILOR_RATE_PER_DAY` 40; idempotency; body max 64KB |
| `POST /bullet` | Reword ONE bullet: shorten / stronger verb / add a keyword | `lib/api/polish-handler.ts`, `lib/ai/polish.ts` | `BULLET_RATE_PER_MIN` 20, `_PER_DAY` 200; body 8KB |
| `POST /rewrite` | Reword the summary, a bullet or a project line as the person asks in free text (NEW 2026-11-17) | same files (`rewriteText`) | `REWRITE_RATE_PER_MIN` 15, `_PER_DAY` 150; body 16KB; 25s timeout |
| `POST /cover-letter` | Cover letter body (3 to 4 short paragraphs) | same | `COVER_RATE_PER_MIN` 4, `_PER_DAY` 30; body 64KB; 40s |
| `POST /import-file` | Read text from an uploaded PDF or Word file (the app then parses it into a profile in the browser) | `lib/api/import-handler.ts`, `lib/import/extract.ts` | 4MB upload max, 60,000 chars of text max, zip-bomb guard 10MB expanded XML |
| `POST /job-url` | Read a job posting from a web address | `lib/api/job-url-handler.ts`, `lib/api/safe-fetch.ts` | SSRF-safe: refuses numeric/private/internal addresses |
| `GET/PUT/DELETE /sync` | One snapshot per signed-in user (profile + resumes + tombstones) | `lib/api/sync-handler.ts` | ETag compare-and-swap, 412 on conflict, 1,000,000 byte snapshot max; 401 when signed out |
| `/resumes`, `/resumes/[id]` | Server-side resumes CRUD (RLS migration; tested in memory) | `lib/api/resumes-handler.ts` | |

Every AI route follows one pattern in `polish-handler.ts` `handle()`: same-origin check (`assertSameOrigin`), per-IP minute and day limiter, body size cap, zod validation (errors list field PATHS only, never echo values), provider lookup (`x-gemini-key` header = bring-your-own-key, else `GEMINI_API_KEY`), timeout, plain-language errors (`ai_unavailable` 503, `ai_quota_exhausted` 503, `ai_bad_output` 502, `ai_failed`), `Cache-Control: private, no-store`.

## AI layer (src/lib/ai)
- `gemini.ts` provider with a **model fallback chain**, default `gemini-3.5-flash, gemini-3.1-flash-lite, gemini-3.8-flash, gemini-flash-latest` (env `GEMINI_MODEL` overrides), 12s per-model timeout (`GEMINI_MODEL_TIMEOUT_MS`), 40s total. Gemini rejects JSON-schema `maxLength`/`minimum`; they are stripped in `toGeminiSchema`.
- `tailor.ts` + `prompts/`: tailoring with grounding (`checks.ts`, `embellishment.ts`, `tense.ts`): numbers/skills not in the profile are dropped or flagged ("needs confirmation" ledger).
- `polish.ts`: bullet modes (`shorten`, `stronger`, `keyword`), `rewriteText` (kinds `summary | bullet | project`), cover letter. Each returns `{text, novel[]}` where `novel` lists words or numbers that are in none of the person's own text so the UI can warn "use only if true". Untrusted text is stripped of forged delimiter tags (`clean()`, NFKC first; the tag list includes `text|instruction|kind` since the rewrite feature). The job description is deliberately NOT a "known source" for the novelty check, so a keyword the person never wrote is flagged.
- Free Gemini tier is roughly 20 requests/day PER MODEL; a shared key cannot serve many users. Users can paste their own key (kept in the tab only, sent only to this server to make the request).

## Data model
- `Resume` (src/lib/schema.ts): `contact{fullName,headline,email,phone,location,links[]}`, `summary`, `skills[{label,items[]}]`, `experience[{id,role,company,location,start,end,bullets[]}]`, `projects[{id,name,link,tech[],bullets[]}]`, `education[{id,school,degree,start,end,details}]`, `certifications[]`. `LIMITS`: jd 12,000, summary 600, bullet 300, bulletsPerRole 8, roles 12.
- Strict schema is used only for imports. Stored drafts and the profile are loaded **leniently** (`src/lib/loose.ts` `looseResume`). History: strict parsing once made a resume without a valid email reload EMPTY (data loss); fixed.
- `Profile` (src/lib/profile.ts): `{focus, resume, nameFull?, hideMiddle?}`. `focus` is one of 10 field families in `src/lib/catalog.ts`. `profileFromResume` and `newResumeFromProfile` make a copy with fresh ids and an EMPTY summary on purpose (the AI writes the summary per job). `parseProfile` keeps the new fields so they sync.
- `Draft` (src/lib/draft-model.ts): `{resume, jd, template, review, job, versions, letter}`. `MAX_JD_CHARS` 12,000, `MAX_LETTER_CHARS` 8,000. `job` (src/lib/job-model.ts) = title, company, url, status (saved/applied/...), appliedAt; `MAX_VERSIONS` 3 earlier versions per job.
- Workspace (src/lib/workspace.ts): many resumes, `MAX_RESUMES` 20, name up to 60 chars; import/export JSON up to 1,000,000 bytes.
- Custom templates (src/lib/custom-templates.ts): up to 12 saved per browser.

## Browser storage keys (localStorage)
`arb.draft.v1` (legacy single draft), `arb.workspace.v1` (resumes), `arb.profile.v1` (profile), `arb.profile.at.v1` (profile timestamp for sync), `arb.profile.template` (preview template chosen on /profile; NEW), `arb.templates.v1` (custom templates), `arb.removed.v1` (deletion tombstones, max 100), `arb.input.*` (half-typed text per tab, sessionStorage via `usePersistedText`), `arb.gemini` (own Gemini key, sessionStorage), `arb.nudge.until` (sign-in nudge snoozed 14 days), `arb.signin.next/last`, `arb.mockauth` (test sign-in only), `arb.probe`, `arb.seeded.<id>` (marks the first resume seeded from the profile). All reads/writes are wrapped in try/catch.

## Accounts and sync
- `src/lib/auth/client.ts`: `supabase | mock | off` chosen by `NEXT_PUBLIC_AUTH_MODE`/Supabase env. `AUTH_MODE=mock` is test-only and refused when `NODE_ENV=production`.
- ONE snapshot per user (profile + resumes + deletion tombstones). `src/lib/sync/model.ts` `mergeSnapshots` is commutative, idempotent and associative (property-tested): edits made on two devices merge, nothing is overwritten.
- `sync/engine.ts` does GET then merge then PUT with ETag; `sync/manager.ts` schedules it (3s after local change, on tab focus if 15s since last, on `online`, every 2 minutes while visible). **Every sync request now has a 20-second timeout** (added 2026-11-17) and shows "offline" instead of hanging. `sync/store.ts` is the tiny always-loaded state; `manager.ts` is loaded lazily via `sync/boot.ts` (landing JS budget).
- Server: Supabase tables `user_data`, `resumes`, `ai_usage`, all with RLS (`supabase/setup.sql`, generated by `npm run db:check`; migrations `0001_init.sql`, `0002_user_data.sql`). 34 security checks ran on the real DB inside a rolled-back transaction and on a throwaway Docker Postgres.
- Sign-out keeps this browser's copy by default; "clear device" removes all `arb.*` keys (for shared computers). "Delete my data" removes the cloud copy.

## Templates and exports
- 23 original single-column ATS-safe templates (no tables, icons, images, text boxes) defined in `src/lib/templates.ts` (`PRESETS`, `presetById`, `DEFAULT_CONFIG` = first preset "classic"). One config drives the preview (`components/ResumePaper.tsx`), print, DOCX, LaTeX and HTML so they always match. `ResumePaper` has `decorative` mode (divs, no h1/h2) for thumbnails.
- `LayoutEditor` (components/builder): drag or arrow reordering of sections, show/hide, rename headings (standard names parse best), contact order. `DesignStep` has three parts: `templates`, `style` (includes the arrange editor) and `export`.
- Exports (src/lib/export): `docx.ts`, `latex.ts` (all templates compile on real pdfLaTeX: `npm run tex:check`), `html.ts`/`html-render.tsx` (pixel-identical to print), `plaintext.ts`, `files.ts`, `letter.ts` (cover letter). PDF = browser print with a print-only copy of the resume (it must NOT use `useDeferredValue`: it once lagged one edit behind).

## Security
- Headers and a strict CSP (`src/lib/csp.ts`) that allows exactly the configured Supabase origin. Nonce-based CSP is still future work.
- Same-origin checks on every POST, body caps, per-IP limits (Upstash in production; per-instance memory otherwise), idempotency keys on tailor, SSRF protection on the job link reader, zip-bomb guard on Word import, no secrets in the client bundle (CI scans for `AIza...`, `sk-...`, `eyJhbGciOi...`).
- The Supabase **anon** key is public by design and is in the client bundle in production (CI builds without `.env.local`, so the scan passes there). Never use the service-role key in the app.
- `docs/THREAT_MODEL.md` has the written threat model.

## Performance budgets (`npm run perf`, `scripts/perf.mjs`)
Landing JS before load <= 150KB (was 140.9KB); /build before load <= 200KB and incl. idle prefetch <= 285KB (raised 270 to 285 for the new features); /studio <= 300KB / 420KB; /quick <= 300KB / 420KB; LCP < 2s, CLS < 0.1; the export code must stay lazy (>= 100KB loaded only after use). Last result 2026-11-17: all PASS (/quick 205.8KB before load, 310.3KB with prefetch). Heavy features are lazy: city list (5.5KB chunk loads on first click of a city box), the profile resume preview (loaded only when opened), the import panel, the sync manager.

## Source map (src)
- `app/` routes above. `components/`: `account/` (AccountMenu, AccountSync, SaveNudge, SignInPage), `builder/` (Builder, DesignStep, JdStep, LayoutEditor, ProfileStep, ReviewStep, controls), `jobs/JobsPage`, `profile/` (Combobox, ImportResume, ProfileEditor, ProfileFields, ProfilePreview, SaveBar), `quick/` (BulletPolish = "Edit and improve your content", CoverLetter, JobLink, PageFit, QuickResume, SkillGapPanel), `studio/` (BulletsEditor, ItemList, ResumesDialog, SectionsEditor, Studio), `ResumePaper`, `ui.tsx` (Button, Card...).
- `lib/`: `catalog.ts` (field families, skills, duties, certs, degrees, months), `cities.ts` + `countries.ts` (city/phone data), `name.ts` (middle-name logic), `validate.ts` (field messages), `ats-score.ts`, `keywords.ts`, `skill-gap.ts`, `fit.ts` (page fit), `job-extract.ts`, `use-profile.ts`, `use-persisted-text.ts`, `workspace.ts`, `draft.ts`, `sample.ts` (SAMPLE_RESUME "Asha Rao" used by tests and "Load example"), `seo.ts`, `site.ts`.
- `supabase/` (migrations, setup.sql, tests), `evals/tailor.eval.ts` (live AI evals: `npm run evals`), `scripts/` (`perf.mjs`, `tex-check.mjs`, `db-check.mjs`), `docs/` (`DEPLOY.md`, `THREAT_MODEL.md`, this folder).
