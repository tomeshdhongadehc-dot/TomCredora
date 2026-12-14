# 06 - Gotchas and lessons (read before debugging)

Condensed from `docs/project-context/08-gotchas-and-lessons.md`.

## Next.js / build
- This Next.js 16 has breaking changes; consult `node_modules/next/dist/docs/`.
- `next typegen` creates global `RouteContext`/`LayoutProps` types; plain `tsc` on a fresh checkout fails (this broke CI on every push).
- Keep `pdf-parse`, `@napi-rs/canvas`, `pdfjs-dist` in `serverExternalPackages`.
- The Next CLI prints a security/upgrade notice that aborts the FIRST `build`/`dev`/`perf` command each time; run it again.
- A root-layout canonical is inherited by every page: set canonicals per page. A page-level `openGraph` replaces the file-based OG image. Footer outside `<main>`. Thumbnails must not render h1/h2 (`ResumePaper decorative`).
- React warns when `padding` shorthand and `paddingBottom` alternate: use longhand only. Header buttons must reserve their space (layout shift made a click miss).
- Never use `useDeferredValue` for the print-only resume (printed one edit behind).

## Phone layout
- Header nav needs `flex-wrap` (320 px). Single-column grids need `grid-cols-1`. Quick page container needs `w-full`. Phone select/input row: select `w-[8.5rem] shrink-0 sm:w-44`, input `min-w-0 flex-1`. Every phone test asserts no horizontal overflow at 320/360/390/412.

## Forms and data
- No `maxLength` on the controlled tel input (breaks Playwright mobile `fill`); cap in code. Trim only the START of the phone string. India: exactly 10 digits; others 7-15.
- Strict-schema loading of stored drafts lost data; always `looseResume`.
- Profile summary is empty by design; tests needing a summary must mock the tailor result with one.
- Do not auto-add JD skills the user lacks.
- City search needs aliases (Bangalore -> Bengaluru, Bombay -> Mumbai).

## Editing on this PC
- Many files are CRLF: scripted multi-line replacements can fail; use the Edit tool. `git add` "LF will be replaced by CRLF" warnings are harmless.
- Long bash heredocs with apostrophes fail in Git Bash (also hit while writing this pack): use the Write tool. Run Python with `-I`.
- An inline `// comment` inside a one-line JS expression swallows the rest of the line.

## Testing
- Two simultaneous Playwright runs cause false failures; low memory kills workers (exit 3221225794): batch mobile specs 4 at a time.
- Mocked AI routes mean e2e cannot prove real Gemini behaviour (`/rewrite` never run live).
- Dev server shows a "1 Insight" overlay badge in screenshots; not in production.

## CI / GitHub
- Pushing changes to `.github/workflows/*` needs the token's `workflow` scope (error "refusing to allow an OAuth App to create or update workflow ... without workflow scope").
- Job time limits are hard; e2e takes ~18+ min on a runner, so it is split by Playwright project. Use `timeout 580 gh run watch <id>` (it blocks) or `gh run view <id> --log-failed`.

## Product lessons
- Console `net::ERR_TIMED_OUT` for `studio?_rsc=...` (prefetch) and `api/v1/sync` come from slow networks; sync times out after 20 s and reports offline.
- JavaScript-only job pages cannot be read by the link reader; the app asks the user to paste.
- Free Gemini quota is per model per day: surface the quota message and offer the user's own key.
- Supabase built-in email is limited to a few per hour: custom SMTP was configured.
