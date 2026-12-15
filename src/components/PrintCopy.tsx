import type { ReactNode } from "react";
import type { TemplateConfig } from "@/lib/templates";

/**
 * The copy of the resume that "Download PDF" prints (hidden on screen).
 *
 * The page margin is zero on purpose. Browsers print a header (date and time, page title) and a footer (the page address)
 * in the margin of every printed page; with no margin there is nowhere for them to go, so the PDF is only the resume.
 * The resume's own margins are padding on this frame, repeated on every page (box-decoration-break: clone), so a second
 * page is padded exactly like the first.
 */
export function PrintCopy({ config, children }: { config: TemplateConfig; children: ReactNode }) {
  return (
    <div className="print-only">
      <style>{`@page { size: ${config.paper === "a4" ? "A4" : "letter"}; margin: 0; }`}</style>
      <div className="print-frame" style={{ padding: `${config.marginIn}in` }}>
        {children}
      </div>
    </div>
  );
}
