import { LOGO_FULL, LOGO_RADIUS, LOGO_SIZE, LOGO_SMALL } from "@/lib/logo";

/** The mark, in the colours of the current theme (green in light mode, mint in dark). Decorative: the name next to it says what it is. */
export function LogoMark({ size = 28, small = false, className }: { size?: number; small?: boolean; className?: string }) {
  const cut = small ? LOGO_SMALL : LOGO_FULL;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${LOGO_SIZE} ${LOGO_SIZE}`} aria-hidden focusable="false" className={className}>
      <rect width={LOGO_SIZE} height={LOGO_SIZE} rx={LOGO_RADIUS} style={{ fill: "var(--accent)" }} />
      {cut.lines.map((l) => (
        <rect key={l.y} x={l.x} y={l.y} width={l.w} height={l.h} rx={l.h / 2} opacity={l.o} style={{ fill: "var(--accent-ink)" }} />
      ))}
      <path d={cut.dart} strokeWidth={cut.dartStroke} strokeLinejoin="round" style={{ fill: "var(--accent-ink)", stroke: "var(--accent-ink)" }} />
      <path d={cut.tick} strokeWidth={cut.tickWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" style={{ stroke: "var(--accent)" }} />
    </svg>
  );
}

/** The mark and the name, with a marker swipe behind "Cred" (the way a keyword is highlighted on a printout). The name reads as one word. */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <LogoMark size={28} />
      <span>
        Tom<span className="brand-hl">Cred</span>ora
      </span>
    </span>
  );
}
