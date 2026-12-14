"use client";

export interface StepperItem<Id extends string> {
  id: Id;
  label: string;
  done: boolean;
  disabled: boolean;
  /** how many things on this step still need the person's attention */
  attention: number;
}

/**
 * Numbered steps joined by a line: where you are, what is finished and what needs attention. It stays at the top while
 * a step is scrolled. Any step that is open to the person can be tapped to go straight to it.
 */
export function Stepper<Id extends string>({ items, current, onSelect, children }: { items: StepperItem<Id>[]; current: Id; onSelect: (id: Id) => void; children?: React.ReactNode }) {
  const at = items.findIndex((s) => s.id === current);
  return (
    <div className="page-bar sticky top-0 z-20 lg:top-[calc(var(--nav-h)+0.5rem)] -mx-4 border-b border-line bg-bg px-4 py-2 [@media(max-height:500px)]:static">
      {/* on the narrowest phones the steps use the page margins too, so every name fits */}
      <nav aria-label="Steps" className="-mx-4 sm:mx-0">
        <ol className="flex">
          {items.map((s, i) => {
            const on = s.id === current;
            const warn = s.attention > 0 && !s.disabled;
            const tick = s.done && !on && !warn;
            const circle = on
              ? "border-accent bg-accent text-accent-ink ring-4 ring-accent-soft"
              : warn
                ? "border-warn bg-warn-soft text-warn"
                : tick
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface text-ink-2";
            const state = warn ? `, ${s.attention} to confirm` : tick ? ", done" : "";
            return (
              <li key={s.id} className="relative min-w-0 flex-1">
                {i > 0 && <span aria-hidden className={`pointer-events-none absolute right-1/2 top-[19px] h-0.5 w-full ${i <= at || (s.done && items[i - 1].done) ? "bg-accent" : "bg-line"}`} />}
                <button
                  type="button"
                  disabled={s.disabled}
                  aria-current={on ? "step" : undefined}
                  aria-label={`Step ${i + 1}: ${s.label}${state}`}
                  onClick={() => onSelect(s.id)}
                  className="group relative z-10 flex min-h-14 w-full flex-col items-center gap-1 rounded-lg py-1 disabled:cursor-not-allowed"
                >
                  <span aria-hidden className={`grid size-8 place-items-center rounded-full border-2 text-sm font-semibold tabular-nums transition-colors duration-[var(--dur)] ${circle} ${!on && !s.disabled ? "group-hover:border-accent" : ""}`}>
                    {warn && !on ? "!" : tick ? "✓" : i + 1}
                  </span>
                  <span aria-hidden className={`max-w-full truncate text-[11px] leading-tight tracking-tight sm:text-sm sm:tracking-normal ${on ? "font-semibold text-ink" : "text-ink-2"}`}>{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      {children}
    </div>
  );
}
