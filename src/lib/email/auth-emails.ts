/**
 * The two emails Supabase sends for email-link sign-in, in TomCredora's look.
 *
 * Supabase sends the email, so the finished HTML is pasted into its dashboard (Authentication, Email Templates);
 * see supabase/email-templates/README.md. The placeholders ({{ .ConfirmationURL }}, {{ .Email }}, {{ .SiteURL }})
 * are Supabase's and are filled in when each email is sent.
 *
 * Self-contained on purpose (no imports, only syntax Node can run directly), so scripts/build-email-templates.mjs
 * can import it and the tests can check it. Email clients are old and strict: tables for layout, inline styles,
 * no images (they are blocked by default), no scripts, a dark-mode override for clients that support it.
 */

export type AuthEmailKind = "magic-link" | "confirm-signup";

export interface AuthEmail {
  /** the subject line to enter next to the template in Supabase */
  subject: string;
  html: string;
}

/** The brand colours (src/app/globals.css), light and dark. */
export const EMAIL_COLORS = {
  page: "#f7f4ee",
  card: "#fffdf9",
  line: "#e2dccf",
  ink: "#1b1a17",
  muted: "#5d5a52",
  accent: "#1f6f5c",
  accentInk: "#ffffff",
  accentSoft: "#dcefe8",
  dark: { page: "#121311", card: "#1c1d1a", line: "#34362f", ink: "#f2efe8", muted: "#b9b5aa", accent: "#4fb79b", accentInk: "#0d1f1a", accentSoft: "#1f332c" },
} as const;

const C = EMAIL_COLORS;
const D = EMAIL_COLORS.dark;

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";

interface Copy {
  subject: string;
  preheader: string;
  title: string;
  lead: string;
  button: string;
  note: string;
}

const COPY: Record<AuthEmailKind, Copy> = {
  "magic-link": {
    subject: "Your TomCredora sign-in link",
    preheader: "Your one-time sign-in link for TomCredora. It works once.",
    title: "Sign in to TomCredora",
    lead: "Tap the button to sign in. There is no password to remember.",
    button: "Sign in to TomCredora",
    note: "This link works once and expires soon. Open it in the same browser where you asked for it.",
  },
  "confirm-signup": {
    subject: "Confirm your email for TomCredora",
    preheader: "One tap to finish creating your TomCredora account.",
    title: "Welcome to TomCredora",
    lead: "You are one step away. Confirm your email to finish creating your account. There is no password to remember.",
    button: "Confirm my email",
    note: "This link works once and expires soon. Open it in the same browser where you asked for it.",
  },
};

/**
 * The button opens our own confirmation page (not Supabase's verify address). Nothing is used up until the person ticks the box and
 * presses the button there, so a mail scanner that opens every link cannot burn the one-time link. {{ .TokenHash }} is Supabase's.
 */
const URL_VAR = "{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email";
const EMAIL_VAR = "{{ .Email }}";
const SITE_VAR = "{{ .SiteURL }}";

export function renderAuthEmail(kind: AuthEmailKind): AuthEmail {
  const t = COPY[kind];
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<title>${t.title}</title>
<style>
  body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table { border-collapse: collapse; }
  a { color: ${C.accent}; }
  @media only screen and (max-width: 480px) {
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .h1 { font-size: 24px !important; line-height: 30px !important; }
    .btn a { display: block !important; }
  }
  @media (prefers-color-scheme: dark) {
    .bg-page { background-color: ${D.page} !important; }
    .bg-card { background-color: ${D.card} !important; border-color: ${D.line} !important; }
    .bg-soft { background-color: ${D.accentSoft} !important; }
    .box { background-color: ${D.card} !important; border-color: ${D.muted} !important; }
    .bg-btn { background-color: ${D.accent} !important; }
    .t-ink { color: ${D.ink} !important; }
    .t-muted { color: ${D.muted} !important; }
    .t-accent, .t-accent a { color: ${D.accent} !important; }
    .t-btn { color: ${D.accentInk} !important; }
    .rule { border-top-color: ${D.line} !important; }
  }
</style>
</head>
<body class="bg-page" style="margin:0;padding:0;background-color:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page};font-size:1px;line-height:1px;">${t.preheader}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-page" style="background-color:${C.page};">
<tr>
<td align="center" style="padding:32px 12px;">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;">
    <tr>
      <td style="padding:0 4px 16px 4px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td width="36" height="36" align="center" valign="middle" class="bg-btn" style="width:36px;height:36px;background-color:${C.accent};border-radius:9px;font-family:${SERIF};font-size:20px;line-height:36px;color:${C.accentInk};font-weight:bold;"><span class="t-btn" style="color:${C.accentInk};">T</span></td>
            <td style="padding-left:10px;font-family:${SERIF};font-size:22px;line-height:36px;color:${C.accent};" class="t-accent">TomCredora</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td class="bg-card px" style="background-color:${C.card};border:1px solid ${C.line};border-radius:16px;padding:36px 36px 32px 36px;">
        <h1 class="h1 t-ink" style="margin:0 0 12px 0;font-family:${SERIF};font-size:28px;line-height:34px;font-weight:normal;color:${C.ink};">${t.title}</h1>
        <p class="t-ink" style="margin:0 0 24px 0;font-family:${SANS};font-size:16px;line-height:24px;color:${C.ink};">${t.lead}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td class="btn" align="left">
              <a href="${URL_VAR}" class="bg-btn t-btn" style="display:inline-block;min-width:200px;padding:14px 28px;background-color:${C.accent};border-radius:10px;font-family:${SANS};font-size:16px;line-height:20px;font-weight:600;color:${C.accentInk};text-align:center;text-decoration:none;">${t.button}</a>
            </td>
          </tr>
        </table>
        <p class="t-muted" style="margin:20px 0 0 0;font-family:${SANS};font-size:14px;line-height:21px;color:${C.muted};">${t.note}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">
          <tr>
            <td class="bg-soft" style="background-color:${C.accentSoft};border-radius:10px;padding:16px;">
              <p class="t-ink" style="margin:0 0 4px 0;font-family:${SANS};font-size:15px;line-height:22px;color:${C.ink};"><strong>One more step, on our page</strong></p>
              <p class="t-ink" style="margin:0 0 12px 0;font-family:${SANS};font-size:14px;line-height:21px;color:${C.ink};">When you open the link, you will see a box to tick. Ticking it confirms that you are 18 or older and that you agree to our <a href="${SITE_VAR}/terms" class="t-accent" style="color:${C.accent};">Terms</a>. The "Confirm my email" button stays off until you do.</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-card" style="background-color:${C.card};border:1px dashed ${C.line};border-radius:8px;">
                <tr>
                  <td width="34" valign="top" style="padding:12px 0 12px 12px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="box" width="20" height="20" style="width:20px;height:20px;border:2px solid ${C.muted};border-radius:5px;font-size:1px;line-height:1px;background-color:${C.card};">&nbsp;</td></tr></table>
                  </td>
                  <td valign="top" class="t-ink" style="padding:11px 12px 11px 2px;font-family:${SANS};font-size:14px;line-height:21px;color:${C.ink};">I confirm that I am 18 or older and agree to the Terms.</td>
                </tr>
              </table>
              <p class="t-muted" style="margin:8px 0 0 0;font-family:${SANS};font-size:12px;line-height:18px;color:${C.muted};">A picture of the box, so you know what to expect. You tick the real one on our page.</p>
              <p class="t-ink" style="margin:12px 0 0 0;font-family:${SANS};font-size:14px;line-height:21px;color:${C.ink};">Our <a href="${SITE_VAR}/privacy" class="t-accent" style="color:${C.accent};">Privacy</a> page says what we keep: your details and resumes, only if you sign in, and you can delete them any time.</p>
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">
          <tr>
            <td class="rule" style="border-top:1px solid ${C.line};padding-top:20px;">
              <p class="t-muted" style="margin:0 0 8px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">Button not working? Copy this address into your browser:</p>
              <p class="t-accent" style="margin:0;font-family:${SANS};font-size:13px;line-height:20px;word-break:break-all;overflow-wrap:anywhere;color:${C.accent};"><a href="${URL_VAR}" class="t-accent" style="color:${C.accent};">${URL_VAR}</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td class="px" style="padding:20px 8px 0 8px;">
        <p class="t-muted" style="margin:0 0 8px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};"><strong>Did not ask for this?</strong> You can ignore this email. Nobody can sign in without the link, and nothing changes. We never ask for a password or a code by email.</p>
        <p class="t-muted" style="margin:0 0 8px 0;font-family:${SANS};font-size:13px;line-height:20px;color:${C.muted};">Questions? Just reply to this email.</p>
        <p class="t-muted" style="margin:0;font-family:${SANS};font-size:12px;line-height:18px;color:${C.muted};">Sent to ${EMAIL_VAR} by TomCredora, the honest ATS resume builder. <a href="${SITE_VAR}" class="t-accent" style="color:${C.accent};">Open TomCredora</a></p>
      </td>
    </tr>
  </table>
</td>
</tr>
</table>
</body>
</html>
`;
  return { subject: t.subject, html };
}

export const AUTH_EMAIL_FILES: Record<AuthEmailKind, string> = {
  "magic-link": "magic-link.html",
  "confirm-signup": "confirm-signup.html",
};
