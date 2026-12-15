import { ImageResponse } from "next/og";
import { LOGO_FULL, LOGO_RADIUS, LOGO_SIZE } from "@/lib/logo";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** The app icon (installed app, large tabs): the TomCredora mark, drawn from the same data as the site's logo. */
export default function Icon() {
  const cut = LOGO_FULL;
  const bg = "#1f6f5c";
  const fg = "#f7f4ee";
  return new ImageResponse(
    (
      <svg width="512" height="512" viewBox={`0 0 ${LOGO_SIZE} ${LOGO_SIZE}`}>
        <rect width={LOGO_SIZE} height={LOGO_SIZE} rx={LOGO_RADIUS} fill={bg} />
        {cut.lines.map((l) => (
          <rect key={l.y} x={l.x} y={l.y} width={l.w} height={l.h} rx={l.h / 2} fill={fg} opacity={l.o} />
        ))}
        <path d={cut.dart} fill={fg} stroke={fg} strokeWidth={cut.dartStroke} strokeLinejoin="round" />
        <path d={cut.tick} stroke={bg} strokeWidth={cut.tickWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    ),
    size,
  );
}
