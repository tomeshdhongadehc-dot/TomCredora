# TomCredora: instructions for Claude Code

**Before doing anything, read `docs/project-context/00-README-START-HERE.md`.** That folder holds the full project context: what the product is, architecture, everything built (with commit hashes), infrastructure and accounts, testing/CI/deploy, gotchas, the owner's working style and safety rules, the current state and the open to-do list.

Key rules (details in `docs/project-context/09-user-preferences-and-working-style.md`):
- Work autonomously, test like a real user on desktop and phone, fix what the tests find, report honestly at the end.
- Never print or commit secrets. Never run a production deploy unless the owner asks for it in that message. Commit and push only when asked.
- This is not the Next.js you know: see `AGENTS.md` and read `node_modules/next/dist/docs/` before Next-specific code.
- Run `npm run check` (typecheck + lint + unit) before saying something works. Never run two Playwright runs at once on port 3201.
