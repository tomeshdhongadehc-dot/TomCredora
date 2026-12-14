# TomCredora sign-in emails

Supabase sends the sign-in emails, so these two HTML files take effect once pasted into the Supabase dashboard.
The source is `src/lib/email/auth-emails.ts`; after changing it run `npm run email:build` (a test fails if these files are stale).

| Email | When Supabase sends it | File | Subject |
|---|---|---|---|
| Magic Link | someone who already has an account asks for a sign-in link | `magic-link.html` | Your TomCredora sign-in link |
| Confirm signup | a new person asks for a link, so the account is created | `confirm-signup.html` | Confirm your email for TomCredora |

## Put them live (about two minutes)

1. Supabase dashboard, project `tomcredora`, then **Authentication**, then **Email Templates** (also called **Emails**).
2. Open **Magic Link**. Set the **Subject** from the table. Replace the whole **Message body** with the contents of `magic-link.html`. Save.
3. Open **Confirm signup**. Same, with `confirm-signup.html`. Save.
4. Check **Authentication**, then **URL Configuration**: **Site URL** must be `https://tomcredora.vercel.app` (it feeds the Terms and Privacy links in the email), and the redirect URL `https://tomcredora.vercel.app/signin` must be allowed.
5. Test: sign in with your own address on the live site and look at the email on a phone and a laptop.

Keep the `{{ .TokenHash }}`, `{{ .Email }}` and `{{ .SiteURL }}` placeholders exactly as they are: Supabase fills them in.

## The confirmation page

The button does not go straight to Supabase. It opens `https://tomcredora.vercel.app/auth/confirm?token_hash=...&type=email`, a page with a tick box ("I confirm that I am 18 or older and agree to the Terms..."); the "Confirm my email" button stays off until it is ticked, and only then is the one-time link used. This also stops company mail scanners, which open every link in a message, from using the link up before the person clicks.

The logo at the top is a PNG, `public/email-logo.png`, linked as `{{ .SiteURL }}/email-logo.png` (email apps cannot show SVG). Redraw it with `npm run email:logo` if the logo changes. If an app blocks images, the name "TomCredora" beside it still shows.

**Order matters when going live:** deploy the site with `/auth/confirm` and `/email-logo.png` first, then paste the new templates. Pasting them first would send people to a page that does not exist yet. Links from emails sent before the change still work (the sign-in page still understands the old Supabase address).

## What the 18+ confirmation records

The sign-in and sign-up pages will not send anything until the person ticks "I am 18 or older, and I agree to the Terms...".
When the account is first created, Supabase keeps two values on the user (`user_metadata`): `adult_confirmed_at` (an ISO time) and
`terms_version` (for example `2026-12`). No date of birth is asked for or kept. Continuing with Google needs the same tick, but nothing is stored on the account,
because Google sign-in cannot carry it there. To make people accept again after changing the Terms, change `TERMS_VERSION` in `src/lib/auth/consent.ts`.

## Good to know

- Emails carry no images (most mail apps block them by default), so the logo is a text mark and the layout still works with images off.
- They follow the reader's light or dark setting in mail apps that support it (Apple Mail, Gmail app, Outlook app).
- Replies go to the sending address (the Gmail account set up as Supabase's custom SMTP sender), which is why the email says "Just reply to this email".
