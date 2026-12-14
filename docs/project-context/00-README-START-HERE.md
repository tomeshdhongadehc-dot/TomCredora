# TomCredora: project context (start here)

This folder is the full memory of the project, written so a brand-new Claude Code session (or a new developer) can pick up exactly where the last one stopped. Last updated: **2026-11-23**.

## How to use it
1. Read this file, then `10-current-state-and-next-steps.md` (what is open right now).
2. Read `09-user-preferences-and-working-style.md` before doing any work. It says how the owner wants you to behave.
3. Read the other files when you touch that area. Every file is standalone.

## The files
| File | What is in it |
|---|---|
| `01-project-overview.md` | What the product is, principles, owner, URLs, accounts, how to run it |
| `02-architecture.md` | Stack, every page and API route, data model, storage keys, sync, AI pipeline, templates, exports, security, performance |
| `03-history-and-changelog.md` | Everything built, in order, with commit hashes and test counts |
| `04-profile-page.md` | Every behaviour of the /profile page in detail (city, phone, name, validation, skills, preview, save bar) |
| `05-quick-resume-and-ai-features.md` | The /quick flow, resume import, job link reader, page fit, content editor, AI rewrite, cover letter, applications tracker |
| `06-infrastructure-and-accounts.md` | Vercel, Supabase, Gmail sender, Google sign-in, Upstash, GitHub, every environment variable (names only), what is done and what is manual |
| `07-testing-ci-and-deploy.md` | Test commands and counts, the Windows test-server setup, CI workflow and its history, deploy steps, perf budgets |
| `08-gotchas-and-lessons.md` | Every trap we hit and how it was fixed (read before debugging) |
| `09-user-preferences-and-working-style.md` | How the owner likes to work, standing rules, safety rules |
| `10-current-state-and-next-steps.md` | Exact state of git, deploy, CI, and the open to-do list |
| `11-conversation-log.md` | What the owner asked, in order, and what happened to each request |

## Five-line summary
- **TomCredora** is a Next.js 16 web app that builds ATS-friendly resumes. The owner fills a profile once, pastes a job description, and Gemini rewords (never invents) the content for that job. 23 templates, exports PDF/DOCX/LaTeX/HTML/TXT/JSON.
- Live at **https://tomcredora.vercel.app** (manual deploy: `npx vercel deploy --prod --yes`). Code on GitHub `tomeshdhongadehc-dot/TomCredora`, branch `main`.
- Accounts and sync use Supabase (email-link sign-in, no password). Without an account everything is saved in the browser.
- The golden rule of the product: **it never invents facts.** Everything is checked by code.
- Project folder on the owner's PC: `C:\Users\HC_User\Desktop\p\STUDY\Auto_Resu_Builder` (Windows 11, Git Bash and PowerShell).

## Never do these (details in file 09)
- Never print, commit or paste secrets (Gemini key, Supabase DB password, Gmail App Password, Google client secret). Only variable NAMES appear in this folder.
- Never run a production deploy unless the owner asks for it in that message.
- Never run two Playwright runs at the same time on port 3201.
- This is **not the Next.js you know**: read `node_modules/next/dist/docs/` before Next-specific code (AGENTS.md says so).
