"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icons";
import type { SectionLink } from "./sections";

/** How far down the screen a section's top has to come to count as the one being read: just below the navigation bar. */
const READING_LINE = 160;

/** The section being read: the last one whose top has passed the reading line. */
function sectionInView(sections: SectionLink[]): string {
  const first = sections[0].href;
  // "#top" is the top of the page and has no element of its own
  const top = (s: SectionLink) => document.getElementById(s.href.slice(1))?.getBoundingClientRect().top;
  const reached = sections.filter((s) => (top(s) ?? Infinity) <= READING_LINE);
  // the last sections may be too short to ever get that far up: at the end of the page, the one asked for wins if it
  // is on screen, and otherwise the last one
  const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  if (atEnd) {
    const asked = sections.find((s) => s.href === window.location.hash);
    const at = asked ? top(asked) : undefined;
    return asked && at !== undefined && at >= 0 && at < window.innerHeight ? asked.href : sections[sections.length - 1].href;
  }
  return reached.length ? reached[reached.length - 1].href : first;
}

/**
 * A small floating bar on the left (large screens), a little above the middle, with one button per section of the
 * page. The section being read is marked; each name shows beside its icon on hover or keyboard focus.
 */
export function SectionRail({ sections }: { sections: SectionLink[] }) {
  const [current, setCurrent] = useState(sections[0].href);

  useEffect(() => {
    const on = () => setCurrent(sectionInView(sections));
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    window.addEventListener("hashchange", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      window.removeEventListener("hashchange", on);
    };
  }, [sections]);

  return (
    <nav aria-label="Sections" className="screen-only glass fixed left-3 top-[44%] z-40 hidden -translate-y-1/2 rounded-full p-1.5 lg:block">
      <ul className="space-y-1 [@media(max-height:700px)]:space-y-0.5">
        {sections.map((s) => {
          const on = s.href === current;
          return (
            <li key={s.href}>
              <a href={s.href} aria-current={on ? "location" : undefined} className={`group relative grid size-10 [@media(max-height:700px)]:size-8 place-items-center rounded-full transition-colors duration-[var(--dur)] ${on ? "bg-ink text-bg" : "text-ink-2 hover:bg-surface hover:text-ink"}`}>
                <Icon name={s.icon} className="size-[1.15rem]" />
                <span className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-xs font-medium text-bg opacity-0 shadow-md transition-opacity duration-[var(--dur)] group-hover:opacity-100 group-focus-visible:opacity-100">
                  {s.label}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
