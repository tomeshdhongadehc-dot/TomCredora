/**
 * The TomCredora mark: a dart (a "send" arrow) trailing lines of resume text, with a tick cut out of its body.
 * One drawing, two cuts: the full one for 28 px and up, a simpler one for tiny sizes (browser tab) where three trail
 * lines would turn to mush. Pure data, no imports, so the site, the icon routes and scripts/build-favicon.mjs all share it.
 * Drawn on a 64 x 64 square with a 15 radius corner.
 */
export interface LogoCut {
  /** the trailing resume lines */
  lines: readonly { x: number; y: number; w: number; h: number; o: number }[];
  /** the dart */
  dart: string;
  dartStroke: number;
  /** the tick, drawn in the background colour so it reads as cut out of the dart */
  tick: string;
  tickWidth: number;
}

export const LOGO_SIZE = 64;
export const LOGO_RADIUS = 15;

export const LOGO_FULL: LogoCut = {
  lines: [
    { x: 8, y: 21, w: 11, h: 4.8, o: 0.5 },
    { x: 4.5, y: 29.6, w: 16, h: 4.8, o: 0.78 },
    { x: 8, y: 38.2, w: 11, h: 4.8, o: 0.5 },
  ],
  dart: "M23 13L60 32L23 51L30.5 32Z",
  dartStroke: 2.4,
  tick: "M33 32.5l5.4 5.2 10.4-11.8",
  tickWidth: 4.4,
};

export const LOGO_SMALL: LogoCut = {
  lines: [{ x: 6, y: 28.6, w: 14, h: 6.6, o: 0.78 }],
  dart: "M22 11L61 32L22 53L30 32Z",
  dartStroke: 2.6,
  tick: "M33 32.6l6 5.8 11.2-12.8",
  tickWidth: 5.4,
};

/** The mark as a standalone SVG string, for scripts. */
export function logoSvg(cut: LogoCut, bg: string, fg: string, px = 64): string {
  const lines = cut.lines.map((l) => `<rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}" rx="${l.h / 2}" fill="${fg}" opacity="${l.o}"/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${LOGO_SIZE} ${LOGO_SIZE}">` +
    `<rect width="${LOGO_SIZE}" height="${LOGO_SIZE}" rx="${LOGO_RADIUS}" fill="${bg}"/>${lines}` +
    `<path d="${cut.dart}" fill="${fg}" stroke="${fg}" stroke-width="${cut.dartStroke}" stroke-linejoin="round"/>` +
    `<path d="${cut.tick}" stroke="${bg}" stroke-width="${cut.tickWidth}" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`
  );
}
