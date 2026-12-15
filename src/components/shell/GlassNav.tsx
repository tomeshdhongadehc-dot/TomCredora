"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Brand } from "../Logo";
import { AccountMenu } from "../account/AccountMenu";
import { Icon } from "./Icons";
import { MENU, type PageLink } from "./pages";
import { SECTIONS_BY_PAGE } from "./sections";

const HOME: PageLink = { href: "/", label: "Home", icon: "home" };
const TEMPLATES: PageLink = { href: "/ats-resume-templates", label: "All templates", icon: "grid" };

const row = "flex h-11 items-center gap-3 rounded-full px-3.5 text-sm hover:bg-surface hover:text-ink";

/** pages with their own sticky bar: on small screens only that one stays, to save room */
const OWN_BAR = ["/quick", "/build"];
/** the workspace fills the screen: the page never scrolls, its columns do */
const FULL_HEIGHT = "/studio";
/** pages about signing in, which do not offer it a second time */
const SIGN_IN = ["/signin", "/signup", "/auth/confirm"];

/**
 * The navigation bar of every page. At the top of a page it sits flat on the background; once the page is scrolled
 * it draws together into a floating pane of frosted glass that stays on screen. When there is no room for the menu,
 * a button opens it as a slide-out panel.
 */
export function GlassNav() {
  const pathname = usePathname() ?? "";
  // a page with sections lists them in the small-screen menu
  const sections = SECTIONS_BY_PAGE[pathname];
  const home = pathname === "/";
  const inColumns = pathname === FULL_HEIGHT;
  const account = !SIGN_IN.includes(pathname);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    // in the workspace the bar follows whichever column is being scrolled, so it behaves as it does elsewhere
    const on = (e?: Event) => setScrolled((inColumns && e?.target instanceof Element ? e.target.scrollTop : window.scrollY) > 16);
    on();
    // scrolling inside a column does not bubble, so it is caught on the way down
    window.addEventListener("scroll", on, { passive: true, capture: inColumns });
    return () => window.removeEventListener("scroll", on, { capture: inColumns });
  }, [inColumns]);
  useEffect(() => {
    const d = drawer.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  // the menu button goes away when there is room for the menu, so the panel it opened goes too
  useEffect(() => {
    const on = () => {
      if (button.current && button.current.offsetParent === null) setOpen(false);
    };
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  // on the home page its first section already stands for it
  const others = [...(home ? [] : [HOME]), ...MENU, TEMPLATES];

  return (
    // the header's empty margins let clicks through to the page scrolling beneath them
    <header className={`screen-only pointer-events-none z-30 shrink-0 px-2 pt-3 min-[360px]:px-3 sm:px-5 ${OWN_BAR.includes(pathname) ? "nav-stick-wide" : "nav-stick"} ${home ? "lg:px-24" : ""}`}>
      <div data-scrolled={scrolled} className={`glass-nav @container pointer-events-auto mx-auto flex h-16 items-center rounded-full border border-transparent px-1 transition-[max-width,background-color,border-color,box-shadow,padding] duration-[var(--dur-slow)] ease-[var(--ease-out)] min-[360px]:px-2 sm:px-3 ${scrolled ? "glass max-w-[66rem]" : "max-w-[72rem]"}`}>
        <div className="flex w-full items-center gap-1">
          <button ref={button} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="Open the menu" className="grid size-11 shrink-0 place-items-center rounded-full text-ink hover:bg-surface-2 @min-[48rem]:hidden">
            <Icon name="menu" />
          </button>
          <Link href="/" aria-label="TomCredora" className="inline-flex min-h-11 items-center px-0.5 font-display text-base min-[360px]:px-1 min-[360px]:text-lg sm:px-2 sm:text-xl">
            <Brand />
          </Link>
          <nav aria-label="Main" className="ml-auto flex items-center gap-0.5 whitespace-nowrap text-sm [&>span>a]:rounded-full">
            {MENU.map((p) => {
              const on = p.href === pathname;
              return (
                // no idle prefetch: these pages carry whole editors, and pages showing the bar have a size budget
                <Link key={p.href} href={p.href} prefetch={false} aria-current={on ? "page" : undefined} className={`hidden rounded-full px-2.5 py-2 transition @min-[48rem]:block ${on ? "bg-accent-soft font-medium text-accent" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}>
                  {p.label}
                </Link>
              );
            })}
            {account && <AccountMenu className="!rounded-full !px-2 sm:!px-3" />}
          </nav>
        </div>
      </div>

      <dialog
        ref={drawer}
        aria-label="Menu"
        onClose={() => setOpen(false)}
        // a tap outside closes it, and so does following any link in it
        onClick={(e) => (e.target === drawer.current || (e.target as HTMLElement).closest("a")) && setOpen(false)}
        className="glass glass-solid pointer-events-auto m-0 mr-auto h-dvh max-h-none w-[min(18rem,85vw)] rounded-r-[2rem] p-0 text-ink backdrop:bg-black/40"
      >
        {open && (
          <div className="min-h-full px-3 py-4">
            <div className="mb-3 flex items-center gap-2.5 border-b border-line pb-3 pl-3.5">
              <Icon name="spark" className="size-6" />
              <p className="font-display text-lg">Menu</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close the menu" className="ml-auto grid size-11 place-items-center rounded-full text-ink-2 hover:bg-surface">
                <Icon name="close" />
              </button>
            </div>
            {sections && (
              <nav aria-label="On this page" className="mb-3 border-b border-line pb-3">
                <p className="px-3.5 pb-1 text-xs font-medium text-ink-2">On this page</p>
                <ul className="space-y-1">
                  {sections.map((s) => (
                    <li key={s.href}>
                      <a href={s.href} className={`${row} text-ink-2`}>
                        <Icon name={s.icon} />
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <nav aria-label="Pages">
              {sections && <p className="px-3.5 pb-1 text-xs font-medium text-ink-2">Pages</p>}
              <ul className="space-y-1">
                {others.map((p) => {
                  const on = p.href === pathname;
                  return (
                    <li key={p.href}>
                      <Link href={p.href} prefetch={false} aria-current={on ? "page" : undefined} className={`${row} ${on ? "bg-accent-soft font-medium text-accent" : "text-ink-2"}`}>
                        <Icon name={p.icon} />
                        {p.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        )}
      </dialog>
    </header>
  );
}
