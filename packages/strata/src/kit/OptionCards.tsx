/**
 * `OptionCards` — pick one of a few things that need more than a word each.
 *
 * A GPU type is a name, a memory size, how many are free and maybe a price;
 * a `<select>` hides all of that behind one line. Each type is a card with
 * those facts on it, and the choice is made by comparing them side by side.
 *
 * One radio group: arrow keys move the choice (roving tab index), the chosen
 * card has the accent border, the accent wash and an accent dot — the one
 * accent, no ring, no shadow. A card that cannot be chosen now still shows
 * its facts, dimmed, with the reason in its own words.
 */
import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface OptionCard {
  value: string;
  /** The name, short: "H100". */
  title: string;
  /** One line under the name: "80 GB". */
  detail?: string;
  /** Facts at the foot: "6 free", "$2.10 per GPU-hour". */
  facts?: ReactNode[];
  /** Cannot be chosen; the reason is said on the card. */
  disabled?: boolean;
  disabledReason?: string;
}

export function OptionCards({
  label, value, onChange, options, columns = 3, className = '',
}: {
  /** The group's accessible name: "GPU type". */
  label: string;
  /** The chosen card's `value`. */
  value: string;
  /** Called with the chosen card's `value`. */
  onChange: (value: string) => void;
  /** The cards: title, one detail line, facts at the foot; a disabled card says why. */
  options: OptionCard[];
  /** Cards per row from the `sm` breakpoint; one column on a phone below 400 px is two. */
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  const selectedIndex = options.findIndex((o) => o.value === value);
  const tabStop = selectedIndex >= 0 && !options[selectedIndex].disabled ? selectedIndex : enabled[0] ?? -1;

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const at = enabled.indexOf(i);
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = enabled[(at + 1) % enabled.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = enabled[(at - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') next = enabled[0];
    else if (e.key === 'End') next = enabled[enabled.length - 1];
    if (next === undefined || next < 0) return;
    e.preventDefault();
    refs.current[next]?.focus();
    onChange(options[next].value);
  };

  const cols = columns === 4 ? 'sm:grid-cols-4' : columns === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3';
  return (
    <div role="radiogroup" aria-label={label} className={`grid grid-cols-2 gap-2 ${cols} ${className}`}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={o.disabled || undefined}
            tabIndex={i === tabStop ? 0 : -1}
            onClick={() => { if (!o.disabled) onChange(o.value); }}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`flex min-h-[44px] min-w-0 flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 text-left ${
              on ? 'border-edge bg-accent-weak' : 'border-edge bg-panel hover:border-edge-hover'
            } ${o.disabled ? 'cursor-not-allowed opacity-60' : ''}`}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-ink">{o.title}</span>
              <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${on ? 'bg-accent' : 'border border-edge-control'}`} />
            </span>
            {o.detail && <span className="text-xs text-ink-muted tabular-nums">{o.detail}</span>}
            {(o.facts?.length || o.disabledReason) ? (
              <span className="mt-1 flex flex-col gap-0.5 text-xs text-ink-muted tabular-nums">
                {o.facts?.map((f, k) => <span key={k}>{f}</span>)}
                {o.disabled && o.disabledReason && <span>{o.disabledReason}</span>}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
