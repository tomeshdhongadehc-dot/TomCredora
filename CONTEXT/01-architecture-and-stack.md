# 01 - Architecture and stack

Condensed from `docs/project-context/02-architecture.md` and `package.json`; see that file for the full source map.

## Stack
Next.js **16.4.6** (App Router, Turbopack), React 19.3.0, TypeScript, Tailwind 4, **zod 4.6.7** (all validation), Vitest 5 (unit), Playwright 1.64 + axe (browser/a11y), `@google/genai` (Gemini), optional `@supabase/supabase-js` (auth + sync) and `@upstash/redis` (shared rate limits/idempotency), `docx`, `jszip`, `pdf-parse` v2, `framer-motion`. Node >= 20.9 (CI uses 24). Deployed on Vercel region `hnd1`. App dev/start port **3200**; tests use **3201** with build dir `.next-test`.
`next.config.ts` has `serverExternalPackages: ["pdf-parse", "@napi-rs/canvas", "pdfjs-dist"]` - do not remove (PDF import route crashes the bundler without it). `vercel.json` = `{"framework":"nextjs","regions":["hnd1"]}`; tests in `tests/deploy-config.test.ts` and `tests/env-example.test.ts` guard config (real Supabase URL/anon key must never be in `.env.example`).

## Pages
`/` landing, `/quick` (one-screen tailored resume), `/profile` (master details, mostly tap-to-pick), `/studio` (3-pane workspace editor, undo/redo, multi-resume manager), `/build` (guided wizard), `/jobs` (applications tracker), `/signin`, `/signup`, `/privacy`, `/terms`, `/ats-resume-templates`, two guides, SEO files. Tool pages are `noindex`; each public page sets its own canonical.

## API routes (`src/app/api/v1`, nodejs runtime, all POST same-origin checked)
| Route | Purpose | Limits per IP |
|---|---|---|
| `POST /tailor` | tailor resume to JD with Gemini (idempotent) | 6/min, 40/day, body 64 KB |
| `POST /bullet` | reword one bullet: shorten / stronger verb / add keyword | 20/min, 200/day |
| `POST /rewrite` | reword summary/bullet/project per free-text instruction (added 2026-11-17) | 15/min, 150/day, 25 s timeout |
| `POST /cover-letter` | 3-4 paragraph body; app adds greeting/signature | 4/min, 30/day |
| `POST /import-file` | extract text from PDF/DOCX (client parses it into a profile) | 4 MB upload, zip-bomb guard |
| `POST /job-url` | read a job posting from a link (SSRF-safe; refuses private/numeric hosts) | |
| `GET/PUT/DELETE /sync` | one snapshot per signed-in user, ETag compare-and-swap, 412 on conflict, 1,000,000 byte max, 401 signed out | |
| `/resumes`, `/resumes/[id]` | server-side resumes CRUD (RLS migration; tested in memory) | |
Common pattern in `lib/api/polish-handler.ts` `handle()`: same-origin check, per-IP minute/day limiter, body cap, zod validation (errors list field paths only), provider lookup (`x-gemini-key` header = user's own key, else `GEMINI_API_KEY`), timeout, plain-language errors (`ai_unavailable` 503, `ai_quota_exhausted` 503, `ai_bad_output` 502, `ai_failed`), `Cache-Control: private, no-store`.

## AI layer (`src/lib/ai`)
- `gemini.ts`: model fallback chain (default `gemini-3.5-flash, gemini-3.1-flash-lite, gemini-3.8-flash, gemini-flash-latest`, env `GEMINI_MODEL` overrides), 12 s per model, 40 s total. Gemini rejects JSON-schema `maxLength`/`minimum`; stripped by `toGeminiSchema`. Free tier is about 20 requests/day per model, so a shared key cannot serve many users; users may paste their own key (kept in the tab's sessionStorage).
- `tailor.ts` + `prompts/`: grounding checks (`checks.ts`, `embellishment.ts`, `tense.ts`): numbers/skills/tech not in the profile are dropped or flagged in a persistent "needs confirmation" ledger.
- `polish.ts`: bullet modes, `rewriteText` (summary | bullet | project), cover letter. Each returns `{text, novel[]}`; `novel` = words/numbers present in none of the person's own text, shown as "use only if true". Untrusted text has forged delimiter tags stripped (`clean()`, NFKC first). The JD is deliberately not a "known source" for novelty.
- Privacy: name, email, phone and links are never sent to our server or AI. Tailoring sends a placeholder contact (`ANONYMOUS_CONTACT` in `lib/tailor-client.ts`) and restores the real contact locally. Rewrite sends only that text, the JD (max 3000 chars) and skill names.
- Skill-gap rule (`lib/skill-gap.ts`): JD skills the user lacks are never auto-added; shown as one-tap "I have this".

## Data model
- `Resume` (`lib/schema.ts`): contact{fullName, headline, email, phone, location, links[]}, summary, skills[{label,items[]}], experience[{id,role,company,location,start,end,bullets[]}], projects, education, certifications. LIMITS: jd 12,000, summary 600, bullet 300, 8 bullets/role, 12 roles.
- Strict schema only for imports; stored drafts and the profile load **leniently** (`lib/loose.ts` `looseResume`) - strict loading once made a resume without a valid email reload empty (data loss).
- `Profile` (`lib/profile.ts`): `{focus, resume, nameFull?, hideMiddle?}`; focus = one of 10 field families (`lib/catalog.ts`). New resumes copy the profile with fresh ids and an EMPTY summary on purpose (the AI writes it per job). Profile edits never rewrite existing resumes; the AI never changes the profile.
- `Draft` (`lib/draft-model.ts`): `{resume, jd, template, review, job, versions, letter}`. Workspace: up to 20 resumes. Custom templates: up to 12 per browser. Applications: one saved resume per job, up to 3 earlier versions.
- localStorage keys: `arb.draft.v1`, `arb.workspace.v1`, `arb.profile.v1`, `arb.profile.at.v1`, `arb.profile.template`, `arb.templates.v1`, `arb.removed.v1` (tombstones, max 100), `arb.nudge.until`, `arb.signin.next/last`, `arb.mockauth` (tests), `arb.seeded.<id>`; sessionStorage `arb.input.*`, `arb.gemini`. All access wrapped in try/catch.

## Accounts and sync
`lib/auth/client.ts` picks `supabase | mock | off` (mock is test-only, refused in production). One snapshot per user (profile + resumes + deletion tombstones); `lib/sync/model.ts` `mergeSnapshots` is commutative/idempotent/associative (property-tested) so two devices merge. `sync/engine.ts` GET -> merge -> PUT with ETag; `manager.ts` schedules (3 s after change, on focus after 15 s, on `online`, every 2 min while visible), lazy-loaded via `sync/boot.ts`; every sync request has a 20 s timeout. Supabase tables `user_data`, `resumes`, `ai_usage` with RLS (`supabase/setup.sql`, migrations 0001, 0002). Sign-out keeps the local copy unless "clear device"; "Delete my data" removes the cloud copy.

## Templates and exports
23 ATS-safe single-column presets (`lib/templates.ts`, default "classic"); one config drives preview (`ResumePaper`), print, DOCX, LaTeX, HTML so they match. LayoutEditor: reorder (drag/arrows), hide, rename headings, contact order. Exports in `lib/export` (docx, latex, html, plaintext, letter). All templates compile on real pdfLaTeX (`npm run tex:check`). PDF = browser print of a print-only resume copy (must not use `useDeferredValue`).

## Security
Strict CSP (`lib/csp.ts`, allows exactly the configured Supabase origin; nonce-based CSP is future work), same-origin checks, body caps, per-IP limits (Upstash in prod when configured, else per instance), idempotency on tailor, SSRF guard, zip-bomb guard, CI scans the client bundle for key patterns. Supabase anon key is public by design; never use the service-role key in the app. See `docs/THREAT_MODEL.md`.

## Performance budgets (`npm run perf`)
Landing JS before load <= 150 KB; /build <= 200 KB (285 KB incl. idle prefetch); /studio and /quick <= 300 KB (420 KB incl. prefetch); LCP < 2 s, CLS < 0.1; export code must stay lazy. All passed 2026-11-17. Heavy features are lazy (city list, profile preview, import panel, sync manager).
