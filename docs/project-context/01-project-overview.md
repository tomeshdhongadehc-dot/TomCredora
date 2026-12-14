# 01. Project overview

## What it is
**TomCredora** (repo/folder name `Auto_Resu_Builder`, package name `tomcredora`): paste a job description, add your details once, get a concise ATS-friendly resume tailored to the job. Edit live, pick a template, export PDF (browser print), DOCX, LaTeX (Overleaf), a standalone HTML+CSS page, plain text, JSON.

## The core principle
**It never invents facts.** The AI only rewords what the person wrote. Every number, skill and technology the AI returns is checked against the person's own text. Anything unsupported is dropped (tailoring) or flagged for the person to confirm (rewrites). Skills in a job description that the person lacks are NEVER auto-added: they appear as one-tap "I have this" buttons (`src/lib/skill-gap.ts`).

## Privacy design
- Name, email, phone and links are never sent to our server or to the AI. Tailoring sends a placeholder contact (`ANONYMOUS_CONTACT` in `src/lib/tailor-client.ts`) and restores the real contact locally.
- The AI sees only experience/skills/job text. The new rewrite feature sends one piece of text, the job description (max 3000 chars) and the skill names.
- Drafts live in browser localStorage. With an account they sync to Supabase (one snapshot per user).

## People and places
| Thing | Value |
|---|---|
| Owner's work email (for identity only, private) | do not copy into requests to outside services |
| Public contact email shown on Privacy/Terms | `tomeshdhongade@gmail.com` (in `docs/DEPLOY.md`) |
| Help/sender Gmail for sign-in emails | `tomcredora.help@gmail.com` (Supabase custom SMTP, smtp.gmail.com port 465) |
| Live site | https://tomcredora.vercel.app |
| GitHub repo | https://github.com/tomeshdhongadehc-dot/TomCredora (branch `main`) |
| GitHub accounts on the PC | `tomeshdhongadehc-dot` (owner of repo, used to push) and `Tomesh-Human-Cloud` (git user.name). Run `gh auth switch --user tomeshdhongadehc-dot` before pushing |
| Vercel | team `tomesh-hc`, project `tomcredora`, account `tomeshdhongadehc-4044`, region `hnd1` (Tokyo) |
| Supabase | project ref `axaqznjlwgbnrgmtcgfv` (Tokyo pooler, aws-0-ap-northeast-1) |
| Domain | `tomcredora.com` was unregistered/available on 2026-10-12; not bought as far as known |
| Local folder | `C:\Users\HC_User\Desktop\p\STUDY\Auto_Resu_Builder` |
| Owner's secrets file (OUTSIDE the repo) | `C:\Users\HC_User\Desktop\p\STUDY\Secrets.txt.txt`. Never read aloud, print or commit. `.gitignore` also ignores `[Ss]ecret*.txt`, `secrets/`, `*.pem`, `*.key` |

## Run it locally
```bash
npm install
cp .env.example .env.local     # add GEMINI_API_KEY (free key from aistudio.google.com/apikey)
npm run dev                    # http://localhost:3200 (the app ALWAYS uses port 3200)
```
- Tests use port **3201** and the build folder `.next-test` so both can run together.
- Without a Gemini key everything works except the AI features (clear message shown).
- The app stack: Next.js **16.4.6**, React 19.3, TypeScript, Tailwind 4, zod 4.6.7, Vitest 5, Playwright 1.64 (+ axe), `@google/genai`, `@supabase/supabase-js`, `@upstash/redis`, `docx`, `jszip`, `pdf-parse` v2, `framer-motion`.

## Product surfaces (what a user sees)
- `/` landing page (templates, how it works) and public SEO pages.
- `/profile` master details, filled once, mostly by tapping (see file 04).
- `/quick` one-screen flow: saved details, job description, template, confirm, create (see file 05).
- `/studio` the Workspace: a 3-pane editor for every section, undo/redo, multi-resume manager.
- `/build` the guided step-by-step wizard (profile, job, review, design/export).
- `/jobs` the Applications tracker (one saved resume per job, status, versions).
- `/signin`, `/signup` email-link sign-in (no password) and optional Google.
- `/privacy`, `/terms`, `/ats-resume-templates`, two guides.
