/**
 * Where a printed resume starts each new page. Pure: the browser measures the blocks, this decides the breaks.
 *
 * The rules are the ones the print layout follows: a block that does not fit in the room left on a page moves whole to
 * the next page (an entry or a bullet is never split when it fits on a page by itself); a section heading stays with
 * the block after it; a block taller than a whole page runs on and breaks where the page fills. Heights are the
 * usable height of a page (paper height less the top and bottom margins), in any unit as long as it is the same one.
 */
export interface Block {
  /** top and bottom of the block, measured from the top of the content area (inside the top margin) */
  top: number;
  bottom: number;
  /** a section heading: keeps with the block that follows it */
  heading?: boolean;
}

export interface PageBreaks {
  /** the `top` of each block that starts a new page (page 2 first), plus the fill points inside blocks taller than a page */
  breaks: number[];
  pages: number;
}

const EPS = 0.5;

export function paginate(blocks: readonly Block[], usable: number): PageBreaks {
  if (!(usable > 0)) return { breaks: [], pages: 1 };
  // a heading and the block after it travel together, unless the two are taller than a page
  const units: Block[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const next = blocks[i + 1];
    if (b.heading && next && next.bottom - b.top <= usable) {
      units.push({ top: b.top, bottom: next.bottom });
      i++;
    } else units.push(b);
  }

  const breaks: number[] = [];
  let shift = 0; // how far the blocks below have been pushed down by the room left empty at page ends
  let end = 0;
  for (const u of units) {
    const top = u.top + shift;
    const bottom = u.bottom + shift;
    const limit = (Math.floor((top + EPS) / usable) + 1) * usable;
    if (bottom <= limit + EPS) {
      end = Math.max(end, bottom);
    } else if (u.bottom - u.top <= usable) {
      shift += limit - top; // moves whole to the top of the next page
      breaks.push(u.top);
      end = u.bottom + shift;
    } else {
      // taller than a page: it breaks where each page fills
      for (let at = limit; at < bottom - EPS; at += usable) breaks.push(at - shift);
      end = Math.max(end, bottom);
    }
  }
  return { breaks, pages: Math.max(1, Math.ceil((end - EPS) / usable)) };
}
