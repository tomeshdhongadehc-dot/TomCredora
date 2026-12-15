import { describe, expect, it } from "vitest";
import { paginate, type Block } from "@/lib/page-breaks";

/** blocks of the given heights stacked with a 4 unit gap, on pages 100 tall */
const stack = (heights: number[], heading: number[] = []): Block[] => {
  let y = 0;
  return heights.map((h, i) => {
    const b: Block = { top: y, bottom: y + h, ...(heading.includes(i) ? { heading: true } : {}) };
    y += h + 4;
    return b;
  });
};

describe("paginate", () => {
  it("one page has no breaks", () => {
    expect(paginate(stack([30, 30, 30]), 100)).toEqual({ breaks: [], pages: 1 });
    expect(paginate([], 100)).toEqual({ breaks: [], pages: 1 });
  });

  it("a block that does not fit moves whole to the next page", () => {
    const blocks = stack([40, 40, 30]); // tops 0, 44, 88: the third ends at 118
    const r = paginate(blocks, 100);
    expect(r.breaks).toEqual([88]);
    expect(r.pages).toBe(2);
  });

  it("a block that ends exactly on the page end stays", () => {
    expect(paginate([{ top: 0, bottom: 100 }], 100)).toEqual({ breaks: [], pages: 1 });
  });

  it("a heading never ends a page alone: it moves with the block after it", () => {
    // heading 10 tall at 80, the entry after it 30 tall: the heading would fit, the entry would not
    const blocks: Block[] = [{ top: 0, bottom: 78 }, { top: 82, bottom: 92, heading: true }, { top: 96, bottom: 126 }];
    const r = paginate(blocks, 100);
    expect(r.breaks).toEqual([82]); // the page starts at the heading, not at the entry
    expect(r.pages).toBe(2);
  });

  it("the room left empty at a page end pushes later blocks down, which can cause the next break sooner", () => {
    // after the push at 60 (page 1 holds only 0..55), block 2 is at 100..., block 3 would have fit unpushed
    const blocks: Block[] = [{ top: 0, bottom: 55 }, { top: 59, bottom: 119 }, { top: 123, bottom: 183 }, { top: 187, bottom: 247 }];
    const r = paginate(blocks, 100);
    expect(r.breaks).toEqual([59, 123, 187]);
    expect(r.pages).toBe(4);
  });

  it("a block taller than a page runs on and breaks where each page fills", () => {
    const r = paginate([{ top: 0, bottom: 250 }], 100);
    expect(r.breaks).toEqual([100, 200]);
    expect(r.pages).toBe(3);
  });

  it("a heading with a block taller than a page stays a plain heading", () => {
    const r = paginate([{ top: 0, bottom: 10, heading: true }, { top: 14, bottom: 300 }], 100);
    expect(r.pages).toBe(3);
  });

  it("ignores a page height that is not positive", () => {
    expect(paginate(stack([30]), 0)).toEqual({ breaks: [], pages: 1 });
  });
});
