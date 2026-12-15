"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { paginate, type Block } from "@/lib/page-breaks";
import { PAPER, type TemplateConfig } from "@/lib/templates";

interface Marks {
  pages: number;
  /** where each page after the first starts, in pixels from the top of the wrapper */
  ys: number[];
}

const same = (a: Marks | null, b: Marks) => !!a && a.pages === b.pages && a.ys.length === b.ys.length && a.ys.every((y, i) => y === b.ys[i]);
const half = (n: number) => Math.round(n * 2) / 2;

/** The blocks the printed page can only break between: the header, each heading, each entry, bullet and line of skills. */
function blocksOf(article: HTMLElement, usable: number, origin: number): Block[] {
  const out: Block[] = [];
  const push = (el: Element, heading = false) => {
    const r = el.getBoundingClientRect();
    if (r.height > 0) out.push({ top: r.top - origin, bottom: r.bottom - origin, ...(heading ? { heading: true } : {}) });
  };
  // a block taller than a page cannot move whole, so it is cut into its parts
  const expand = (el: Element) => {
    if (el.getBoundingClientRect().height <= usable || el.children.length === 0) return push(el);
    for (const k of Array.from(el.children)) expand(k);
  };
  for (const child of Array.from(article.children)) {
    if (child.tagName !== "SECTION") expand(child);
    else
      for (const k of Array.from(child.children)) {
        if (k.tagName === "H2") push(k, true);
        else expand(k);
      }
  }
  return out;
}

/**
 * Shows where the printed resume really starts each new page, drawn over the preview: a dashed line with the page number
 * at every break, and the page count in the corner. The breaks follow the print rules (an entry that does not fit moves
 * whole to the next page, a heading stays with its entry), so what is above a line is what prints on that page.
 */
export function PageMarks({ children, paper, marginIn }: { children: ReactNode; paper: TemplateConfig["paper"]; marginIn: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<Marks | null>(null);

  const measure = () => {
    const box = wrap.current;
    const article = box?.querySelector<HTMLElement>(".rp-article");
    if (!box || !article) return;
    const ar = article.getBoundingClientRect();
    const p = PAPER[paper];
    const scale = ar.width / p.widthIn; // pixels per inch at this zoom
    const pad = marginIn * scale;
    const usable = p.heightIn * scale - 2 * pad;
    if (!(usable > 0)) return;
    const origin = ar.top + pad;
    const { breaks, pages } = paginate(blocksOf(article, usable, origin), usable);
    const lift = parseFloat(getComputedStyle(article).fontSize) * 0.35; // the line sits in the gap above the block
    const next: Marks = { pages, ys: breaks.map((b) => half(b + origin - box.getBoundingClientRect().top - lift)) };
    setMarks((prev) => (same(prev, next) ? prev : next));
  };

  // after every render (the resume or the template changed), and when the width changes or fonts arrive
  useLayoutEffect(measure);
  useLayoutEffect(() => {
    const box = wrap.current;
    if (!box) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(box);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- measure only reads refs and the two props below
  }, [paper, marginIn]);

  const pages = marks?.pages ?? 1;
  return (
    <div ref={wrap} className="relative">
      {children}
      <p role="status" className="sr-only">
        {pages === 1 ? "Your resume fits on one page." : `Your resume is ${pages} pages long.`}
      </p>
      {marks && pages > 1 && (
        <div aria-hidden className="screen-only pointer-events-none absolute inset-0 overflow-hidden">
          <span className="absolute right-2 top-1.5 rounded-full bg-accent px-2 py-0.5 text-xs font-medium leading-none text-accent-ink">{pages} pages</span>
          {marks.ys.map((y, i) => (
            <div key={i} className="absolute inset-x-0 border-t-2 border-dashed border-accent/70" style={{ top: y }}>
              <span className="absolute right-1 top-0 grid size-5 -translate-y-1/2 place-items-center rounded-full bg-accent text-xs font-medium leading-none text-accent-ink">{i + 2}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
