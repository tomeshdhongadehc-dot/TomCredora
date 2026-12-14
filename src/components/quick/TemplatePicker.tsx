"use client";

import { useState } from "react";
import type { Resume } from "@/lib/schema";
import { PRESETS, type TemplateConfig } from "@/lib/templates";
import { ResumePaper } from "../ResumePaper";
import { Chip } from "../ui";

const FIRST = 6;

/**
 * The templates as small pictures of a real resume (the person's own details, or an example while there are none), so
 * a first-time user can choose by looks. Six are shown, with a card that brings out the rest.
 */
export function TemplatePicker({ resume, config, onPick }: { resume: Resume; config: TemplateConfig; onPick: (c: TemplateConfig) => void }) {
  const [all, setAll] = useState(false);
  const picked = PRESETS.find((p) => p.id === config.id);
  // a template chosen from further down takes the last place of the short list, so it is never hidden
  const first = PRESETS.slice(0, FIRST);
  if (picked && !first.includes(picked)) first[FIRST - 1] = picked;
  const cards = all ? PRESETS : first;
  const hidden = PRESETS.length - FIRST;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <div role="radiogroup" aria-label="Template" className="contents">
        {cards.map((p) => {
          const on = config.id === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(p.config)}
              className={`rounded-xl border p-2 text-left transition duration-[var(--dur)] ease-[var(--ease-out)] hover:-translate-y-0.5 ${on ? "border-accent ring-2 ring-accent/30" : "border-line hover:border-ink-2/50"}`}
            >
              <div className="pointer-events-none max-h-56 overflow-hidden rounded-md border border-line">
                <ResumePaper resume={resume} config={p.config} showGuide={false} decorative />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 px-1">
                <span className="text-sm font-medium">{p.name}</span>
                {on && <Chip tone="good">Selected</Chip>}
              </div>
              <p className="px-1 pb-1 text-xs text-ink-2">{p.blurb}</p>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setAll((a) => !a)}
        aria-expanded={all}
        className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-surface-2/40 p-4 text-center transition hover:border-accent hover:bg-accent-soft/40"
      >
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-accent-soft font-display text-lg text-accent">{all ? "−" : `+${hidden}`}</span>
        <span className="text-sm font-medium">{all ? "Show fewer templates" : "Show more templates"}</span>
      </button>
    </div>
  );
}
