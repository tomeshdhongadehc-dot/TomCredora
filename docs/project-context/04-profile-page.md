# 04. The /profile page (every behaviour)

Component: `src/components/profile/ProfileEditor.tsx` (with `ProfileFields.tsx`, `Combobox.tsx`, `ImportResume.tsx`, `ProfilePreview.tsx`, `SaveBar.tsx`). Hook: `src/lib/use-profile.ts`. Messages: `src/lib/validate.ts`. Data: `src/lib/cities.ts`, `src/lib/countries.ts`, `src/lib/name.ts`, `src/lib/catalog.ts`.

The profile is the master copy of the person's details. It is the SAME shape as a Resume. New resumes start from a copy (fresh ids, empty summary). The AI only edits copies, so **a profile edit never rewrites existing resumes** and the AI never changes the profile.

## Sections in order
1. Header (TomCredora link, "My profile" badge, nav "Other modes": Quick resume, Workspace, Applications, account menu).
2. Title + intro, optional **SaveNudge** ("Do not lose your profile", shown only when accounts are available, nobody is signed in, the profile has content, and not snoozed 14 days).
3. **Profile strength** card: percent (`completeness()` in profile.ts), progress bar, "Next: ..." hint, buttons: **Create a resume from this**, **Load example** (SAMPLE_RESUME), **Import my resume**, **Use my current resume's details** (only when the profile is empty).
4. **Your field**: pick one of 10 field families; this drives the suggestions below.
5. **About you**: Full name, Your title (optional, shown at the top of the resume), Email (required), Phone, City+country, links.
6. **Skills**, **Work experience**, **Education**, **Certifications**, **Projects**.
7. **Preview** (new): "Show my resume preview" opens your details in a template of your choice.
8. **SaveBar** (new), sticky at the bottom.

## About you
- **Full name** + checkbox to **hide the middle name on the resume**. The full name is kept in `profile.nameFull`; `profile.hideMiddle` is the flag; the resume gets `resumeName(full, hide)` (drops middle words when hidden; `hasMiddle` = 3 or more words). A name is checked for letters only.
- **Your title (optional)** at the top of the About section (`contact.headline`).
- **City, country**: a combobox. Typing "pu" shows "Pune, Maharashtra, India". About 230 cities worldwide plus common old names (Bangalore finds Bengaluru, Bombay finds Mumbai, Gurgaon, Trivandrum, Kiev, Madras, Calcutta, Vizag...). Ranking: name starts with the text, then a word of it or an alias, region, country, then (3+ letters) contains. Keyboard friendly, listbox is labelled "Places" (do not use label words in listbox aria-labels: `getByLabel` is substring matching). The city list is a separate lazy 5.5KB chunk loaded on first use. Picking a city also sets the phone country.
- **Phone**: a country-code dropdown (about 55 countries, `countries.ts`) next to the number. The code is auto-selected from the chosen city's country. The saved phone string is `"+91 98765 43210"` (`joinPhone`/`splitPhone`; the code can be split back out, longest code first so +971 beats +97). Number length is capped at 20 in code. **Do not put `maxLength` on this controlled tel input** (it misbehaves with Playwright mobile `fill`). A space typed at the end is kept (only the start is trimmed). India requires exactly 10 digits ("do not type the +91 again"); other countries 7 to 15 digits.
- **Links**: a row of add buttons `+ LinkedIn`, `+ GitHub`, `+ Portfolio`, `+ Other`. Once a kind is added its button disappears (Other can repeat). Max 5 links. Each link row has a name and an address; the address must be a full https:// web address and must belong to that site for LinkedIn/GitHub.

## Skills
- Suggestions come from the chosen field's groups. Tap to select or unselect. "Add your own" box per group (min 2 characters, duplicates explained).
- A region "Your selected skills" at the bottom collects EVERYTHING selected from every group, showing `(N of 30)`.
- **Limit: 30 skills** (`MAX_SKILLS`). At the limit unselected suggestions are disabled, the add box is disabled, and a status line says it is the most a resume should carry; removing one frees a place. Per group max 25 items.

## Work experience
Role card: Job title, Company, **City (required, not optional)**, start month+year, end month+year or "I work here now", up to 8 bullets ("Edit point"). Missing pieces are explained once the role is started. Date order is checked.

## Education
School or college, **Degree** is a combobox (list labelled "Qualifications": scrolls, works on phones, you may also type your own), From year, To year, Grade or details (optional).

## Projects
Project name, Built with (comma separated tech, max 15; saved on every keystroke), Link (optional, full address), What it does (one line).

## Validation, tooltips and messages (all fields)
- Helper `Labelled` wraps each field: label, required asterisk (outside the `<label>` text), tooltip via `title`, and an error message with `aria-invalid` + `aria-describedby`.
- Messages show **after the field loses focus** (or immediately for started cards, `showNow`), never while still typing; they clear as soon as the value is fixed. They only guide, they never block typing or saving (an unfinished profile is kept).
- Message text lives in `MESSAGES` in `validate.ts` (email, name letters only, phone digits, URL, link name/address, role title, company, city, start, end, school, degree, project name, skill short/duplicate).
- Invalid fields get a border via a rule in `globals.css`.
- Grids use `grid grid-cols-1 gap-3 sm:grid-cols-2` (a bare `grid-cols` single column lets content stretch the page on phones).

## Preview (new 2026-11-17)
`ProfilePreview.tsx` is loaded with `next/dynamic` only after pressing "Show my resume preview". A **Template** select lists all 23 presets and is remembered in `localStorage` key `arb.profile.template`. It draws `ResumePaper` live from the profile (updates as you type). Nothing is sent anywhere. It does not allow reordering sections (that exists on the /quick result and in /studio).

## Save status (new 2026-11-17)
`SaveBar.tsx` (sticky bottom, `data-testid="save-status"`, `role="status"`) says:
- "Nothing to save yet. Your changes are saved automatically as you type." (empty profile)
- "Saving..." (pending), then "Saved in this browser on this device." plus a link "Sign in to keep it on every device" when signed out and accounts are on
- Signed in and synced: "Saved to your account (email)"; syncing: "Saved. Updating your account..."; offline/error: "Saved in this browser. Could not reach your account yet; it will try again."
- A **Save now** button calls `saveNow()` (flushes immediately and asks for a sync).
`useProfile`: autosave debounced 400ms, also flushes on `pagehide`, `visibilitychange`, `focusout`, `beforeunload`. `saved` is set true when data is loaded from storage (bug fixed: it used to stay false forever so the label said "Saving...").

## Import my resume
Panel `ImportResume.tsx` (lazy): paste text, or upload PDF/DOCX (4MB max). Server extracts text (`/api/v1/import-file`), the browser parses it into a profile (`lib/import/parse.ts`). It warns before replacing an existing profile. Message after: "Imported. Check each section below and fix anything we got wrong."

## Tests for this page
`e2e/profile.spec.ts`, `profile-fields.spec.ts` (city, phone, name, links, skills, degree, a11y light/dark, 320/360/412px no sideways scroll), `profile-validation.spec.ts`, `profile-save-preview.spec.ts` (save bar incl. signed-in case, preview, scroll visibility), `account-data.spec.ts` (everything saved, fetched on another device, editable, edits travel back), unit `tests/profile-fields.test.ts`, `tests/profile.test.ts`.
