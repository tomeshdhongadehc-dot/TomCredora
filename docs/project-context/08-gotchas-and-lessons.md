# 08. Gotchas and lessons (read before debugging)

## Next.js 16 / build
- AGENTS.md: this Next.js has breaking changes; read `node_modules/next/dist/docs/` before Next-specific code.
- `next typegen` generates the global `RouteContext`, `LayoutProps` types. A clean checkout has none, so `tsc` alone fails (this broke CI on every push).
- `pdf-parse` (and `@napi-rs/canvas`, `pdfjs-dist`) must stay in `serverExternalPackages` or dev/prod crash on the import route.
- The Next CLI prints a security/upgrade notice that **aborts the first** `npm run build`/`dev`/`perf` command each time; run the same command again.
- A root-layout canonical is inherited by every page: set canonicals per page. A page-level `openGraph` REPLACES the file-based OG image (name it again). Footer must sit outside `<main>`. Thumbnails must not render h1/h2 (`ResumePaper decorative`).
- React warns when `padding` shorthand and `paddingBottom` swap between renders: use longhand only (e2e/console.spec.ts fails on any console error or React warning).
- Header button must reserve its space (layout shift made a click miss).
- Do not use `useDeferredValue` for the print-only resume copy (printed one edit behind, about 1 in 6 runs).

## Layout on phones
- Header nav needs `flex-wrap` or 320px overflows.
- A single-column grid needs `grid-cols-1` (`minmax(0,1fr)`) or content min-width stretches the page. Use `grid grid-cols-1 gap-3 sm:grid-cols-2`.
- The Quick page container needs `w-full` (`screen-only mx-auto w-full max-w-3xl`), otherwise (as a flex item with auto margins) its min-content width made the page 51px wider at 320px once the arrange editor opened.
- Phone select/input in a row: select `w-[8.5rem] shrink-0 sm:w-44`, input `min-w-0 flex-1`; do not use `w-full` on both.
- Every phone-width test asserts `scrollWidth - clientWidth <= 0` at 320/360/390/412.

## Forms and data
- `maxLength` on the controlled tel input misbehaves with Playwright mobile `fill`: enforce length in code (`slice(0, 20)`).
- Phone splitting: trim only the START (a typed trailing space must stay); strip leading `[\s.-]` after the code, not brackets (`(415)`).
- Storing a draft with the STRICT schema lost data when the email was not valid yet. Always load stored drafts/profile with `looseResume`; strict only for imports.
- Profile summary is empty on purpose; tests that need a summary must mock the tailor result with one.
- Duty suggestions in the catalog must contain no digits (honesty rule, unit-tested).
- Do not auto-add job skills the user lacks (fabrication). One-tap "I have this" instead.

## Editing files on this PC
- Many source files are **CRLF**. Multi-line scripted replacements can fail; prefer the Edit tool, or normalise with care. `git add` prints "LF will be replaced by CRLF" warnings: harmless.
- Long bash heredocs containing apostrophes fail in Git Bash. Use the Write tool or small scripts in the scratchpad, run Python with `-I`.
- An inline `// comment` inside a one-line JS expression swallows the rest of the line (this broke a typecheck once): put comments on their own line.
- Use Windows-safe `sed -i` carefully on package.json (CRLF).

## Testing
- Never run two Playwright runs at once. Use `--workers=1`. Load causes false failures (timeouts in axe, landing keyboard test, account-data), which pass when rerun alone.
- Windows can run out of memory during a long run: workers die with exit code 3221225794. Run the mobile project in batches of 4 spec files.
- `getByLabel` is substring matching: a listbox aria-label containing a field label word makes the field ambiguous (Places/Qualifications were chosen for that reason). The required asterisk must be outside the `<label>`.
- Mocked AI routes mean e2e cannot prove real Gemini behaviour.
- City search needed aliases ("bangalore", "bombay") to find the modern names.
- The Next.js dev overlay badge ("1 Insight") appears in screenshots from the dev server; it is not in production.
- After upgrading dependencies, delete `.next-test` and restart the test server so it does not run stale code.

## CI / GitHub
- A workflow file change needs the `workflow` token scope. Push is rejected otherwise ("refusing to allow an OAuth App to create or update workflow ... without `workflow` scope").
- A job has a hard time limit (`timeout-minutes`); the e2e suite takes about 18+ minutes on a GitHub runner, so it is split by Playwright project.
- `gh run watch` blocks; use `timeout 580 gh run watch <id>` and repeat, or `gh run view <id> --log-failed`.

## Browser automation (Claude in Chrome)
- Several Chrome browsers may be connected. Always ask the owner which one (`AskUserQuestion` listing every browser by display name and deviceId), then `select_browser`. Device lists can change between asking and selecting: re-list, and ask again if the chosen one vanished. Never pick for them.
- Close tabs you opened when done.

## Product lessons
- Console errors like `net::ERR_TIMED_OUT` on `studio?_rsc=...` (link prefetch) and `api/v1/sync` are network timeouts from the user's connection, not bugs. Sync now times out after 20s and reports offline.
- A JavaScript-only job page cannot be read by the link reader; the app tells people to check the text and offers paste.
- The free Gemini quota is per model per day; surface the quota message, offer own key.
