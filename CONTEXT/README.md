# TomCredora (folder `Auto_Resu_Builder`) - CONTEXT pack, start here

Written 2026-11-23 for a new Claude session on a different computer. Sources: project files, `git log`, `AGENTS.md`, the existing deep-dive docs in `docs/project-context/` (files 00-11, written 2026-11-23 by the previous session) and the user messages of the Claude Code transcript (2026-10-08 to 2026-11-23). Unverified statements are marked **(unverified)**. No secrets or personal contact details are in this pack (the existing docs mention a few identifiers; look there if needed).

## What it is
**TomCredora** (package name `tomcredora`): a Next.js 16 web app that builds **ATS-friendly resumes**. The user fills a profile once, pastes a job description, and Gemini rewords (never invents) the content for that job. 23 original single-column templates; exports PDF (browser print), DOCX, LaTeX (Overleaf), standalone HTML+CSS, TXT, JSON. Accounts and cross-device sync via Supabase (email-link sign-in, optional Google); without an account everything lives in the browser. Free to run (free Gemini tier, free Vercel/Supabase tiers, bring-your-own-key option).
**Golden rule: it never invents facts**; everything the AI returns is checked in code against the person's own text.

## Status (2026-11-23)
- Live: https://tomcredora.vercel.app runs the deploy of **2026-11-13** (commit `d36f465`). Later work is committed/pushed but **not deployed** (Vercel is not connected to GitHub; deploy is manual).
- Git `main`: `origin/main` = `ab1ef42`; local `main` is **1 commit ahead** (`9b68f1b`, CI job split) because the GitHub token lacks the `workflow` scope. `docs/project-context/` and this `CONTEXT/` folder are untracked.
- CI (GitHub Actions) failed on runs #1-#7; typecheck and audit causes fixed and pushed; e2e time-limit fix is the unpushed commit.
- Tests last verified 2026-11-17: 578 unit pass (1 skipped), e2e about 800 across desktop + mobile pass, lint/typecheck clean, perf budgets pass.

## Moving to another computer
- Clone `https://github.com/tomeshdhongadehc-dot/TomCredora` (branch `main`) -> you get everything except: `.env.local` (secrets), the unpushed commit `9b68f1b`, and the untracked `docs/project-context/` + `CONTEXT/`. Copy those folders over by hand (or commit them) and recreate `.env.local` from `.env.example` plus the owner's own secrets (never ask for them in chat; the owner enters secrets in dashboards).
- The owner keeps a secrets file outside the repo (in the `STUDY` folder above the project). Do not read it aloud or copy it.
- Auto-memory notes from the old PC live outside the repo (`C:\Users\HC_User\.claude\projects\...\memory\`); this pack replaces them.

## Folder map
```
src/app            routes: /, /quick, /profile, /studio, /build, /jobs, /signin, /signup, /privacy, /terms, guides, seo files;
                   src/app/api/v1/{tailor,bullet,rewrite,cover-letter,import-file,job-url,sync,resumes}
src/components     account/ builder/ jobs/ profile/ quick/ studio/ + ResumePaper, ui
src/lib            ai/ (gemini, tailor, polish, prompts, checks), api/ (handlers, safe-fetch), export/ (docx, latex, html, plaintext, letter),
                   import/, sync/, auth/, templates.ts, schema.ts, profile.ts, catalog.ts, cities.ts, countries.ts, validate.ts, skill-gap.ts, fit.ts ...
tests/             vitest unit tests      e2e/   Playwright specs      evals/  live Gemini evals
supabase/          migrations + setup.sql + tests      scripts/  perf.mjs, tex-check.mjs, db-check.mjs
docs/              DEPLOY.md, THREAT_MODEL.md, project-context/ (12 detailed files, READ them for depth)
.github/workflows  ci.yml          AGENTS.md  "this is NOT the Next.js you know" rule
CONTEXT/           this pack
```

## Pack index
- `01-architecture-and-stack.md` - stack, routes, AI layer, data/storage, sync, security, performance
- `02-what-has-been-done.md` - chronological history and decisions
- `03-current-state-and-open-work.md` - git/deploy/CI state, prioritized to-do, owner actions
- `04-user-preferences-and-conventions.md` - how the owner works, safety rules
- `05-commands-and-setup.md` - commands, env var NAMES, Playwright on Windows, deploy checklist
- `06-gotchas.md` - traps hit and their fixes
- Deep detail: `docs/project-context/00..11` (profile page behaviour, /quick features, infrastructure/accounts, conversation log).

## Read first
`AGENTS.md`: this Next.js (16.4.6) has breaking changes; read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code.
