"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { getAuth, isEmailLinkType, LINK_EXPIRED, type EmailLinkType } from "@/lib/auth/client";
import { MIN_AGE, newConsent } from "@/lib/auth/consent";
import { startSync } from "@/lib/sync/boot";

const btn = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-base font-medium transition active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50";
const primary = `${btn} bg-accent text-accent-ink shadow-sm hover:brightness-110`;
const secondary = `${btn} border border-line bg-surface hover:bg-surface-2`;

interface Link2 {
  tokenHash: string;
  type: EmailLinkType;
}

/**
 * Where the button in the sign-in email lands. Nothing happens when this page opens: the link is used up only when the
 * person ticks the box and presses "Confirm my email". That way a mail scanner that opens every link in a message cannot
 * burn the one-time link, and the 18+ and Terms confirmation is made at the moment the account is opened.
 */
export function ConfirmEmailPage() {
  const router = useRouter();
  const uid = useId();
  const [link, setLink] = useState<Link2 | null | undefined>(undefined); // undefined: not read yet, null: not a usable link
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const auth = getAuth();

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const tokenHash = q.get("token_hash") ?? "";
    const type = q.get("type");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the address
    setLink(tokenHash && tokenHash.length <= 300 && isEmailLinkType(type) ? { tokenHash, type } : null);
  }, []);

  useEffect(() => {
    if (link === null || error) heading.current?.focus();
  }, [link, error]);

  async function confirm() {
    if (!auth || !link || !adult || busy) return;
    setBusy(true);
    setError(null);
    const r = await auth.confirmEmailLink(link.tokenHash, link.type, newConsent());
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    await startSync();
    router.replace("/signin"); // signed in now: that page moves on to where the person was going, or shows their account
  }

  const unusable = link === null || !auth;

  return (
    <main id="main" className="mx-auto flex min-h-[calc(100dvh-var(--nav-h))] w-full max-w-md flex-col justify-center px-5 py-10 sm:px-8">
      {link === undefined ? null : unusable ? (
        <div>
          <h1 ref={heading} tabIndex={-1} className="font-display text-3xl outline-none">
            This link cannot be used
          </h1>
          <p role="alert" className="mt-4 rounded-lg bg-bad-soft px-3 py-2.5 text-sm text-bad">
            {!auth ? "Sign-in is not available right now." : LINK_EXPIRED}
          </p>
          <Link href="/signin" className={`${primary} mt-6`}>
            Request a new link
          </Link>
        </div>
      ) : (
        <div>
          <h1 ref={heading} tabIndex={-1} className="font-display text-3xl outline-none">
            Confirm your email
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-2">One last step to open your TomCredora account. No password, nothing to remember.</p>

          <label className="mt-6 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl py-2 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={adult}
              onChange={(e) => setAdult(e.target.checked)}
              aria-describedby={`${uid}-hint`}
              className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
            />
            <span>
              I confirm that I am {MIN_AGE} or older and agree to the{" "}
              <Link href="/terms" prefetch={false} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                Terms<span className="sr-only"> (opens in a new tab)</span>
              </Link>
              . The{" "}
              <Link href="/privacy" prefetch={false} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                Privacy<span className="sr-only"> (opens in a new tab)</span>
              </Link>{" "}
              page says what we keep: your details and resumes, only if you sign in, and you can delete them any time.
            </span>
          </label>

          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-bad-soft px-3 py-2.5 text-sm text-bad">
              {error}
            </p>
          )}

          <button type="button" onClick={confirm} disabled={!adult || busy} aria-busy={busy} className={`${primary} mt-4`}>
            {busy ? "Confirming…" : "Confirm my email"}
          </button>
          <p id={`${uid}-hint`} className="mt-3 text-center text-sm text-ink-2">
            {adult ? "Thank you. Press the button to finish." : "Tick the box above to turn on the button."}
          </p>
          {error && (
            <Link href="/signin" className={`${secondary} mt-4`}>
              Request a new link
            </Link>
          )}
        </div>
      )}
    </main>
  );
}
