/**
 * The one step indicator. A file of its own, apart from `Layout.tsx`, for the
 * same first-paint reason as `Actions.tsx`.
 */
import type { KeyboardEvent, ReactNode } from 'react';
import { Check } from 'lucide-react';

export interface StepItem {
  id: string;
  label: string;
  /** The answer so far (a rail shows it under the label). */
  summary?: ReactNode;
  /** A tooltip on the step: when it happened. */
  title?: string;
}

/**
 * The one step indicator.
 *
 * `row` is a numbered line across the top of a short wizard; `rail` is a
 * column where each step shows the answer given to it. At
 * `md` and below both become one line, "Step 2 of 5 · Location", because a
 * five-step rail would take ~300 px of an 844 px phone before the question.
 *
 * `segments` is a row of numbered segments under top rules (the rules are the
 * progress), four to a line on a phone. Every step can be chosen when
 * `onSelect` is given; arrow keys, Home and End move between them.
 * `phoneColumns={2}` lays long labels out two to a line instead, so they are
 * read rather than cut ("Releasing 0.1.0", not "Rel…").
 */
export function Stepper({
  steps, current, variant = 'row', onSelect, canSelect, label = 'Progress', className = '', phoneColumns = 4,
  showSummary = false, bar = true, numbers = true, phoneLine = false,
}: {
  /** The steps, in order. */
  steps: StepItem[];
  /** The current step's `id`. An id not in `steps` falls back to the first step. */
  current: string;
  /**
   * `row` (the default) is a numbered line across the top of a short wizard;
   * `rail` is a column where each step shows its `summary`; `segments` is a
   * row of numbered boxes under top rules. Below `md`, `row` and `rail`
   * become one line, "Step 2 of 5 · Location".
   */
  variant?: 'row' | 'rail' | 'segments';
  /** Makes reachable steps buttons. */
  onSelect?: (id: string) => void;
  /**
   * Which steps `onSelect` can reach. Default: in `row` and `rail`, the
   * completed steps (never the current one); in `segments`, every step.
   */
  canSelect?: (id: string) => boolean;
  /** The list's accessible name ("Setup progress"). */
  label?: string;
  className?: string;
  /** `segments` only: steps per line below `md` (default four). */
  phoneColumns?: 2 | 4;
  /**
   * `segments` only: each box shows its step's `summary` as a second line
   * (the answer so far, "Now", "—") — a question-by-question flow's strip.
   */
  showSummary?: boolean;
  /**
   * `segments` only: with `phoneLine`, a progress bar under the phone's
   * "Step 2 of 5" line (default on). The boxes' top rules carry progress
   * everywhere else, so no bar is drawn under them.
   */
  bar?: boolean;
  /**
   * `segments` only: the number badge in each box (default on). Off for a
   * strip that is label + answer only; the number
   * stays for screen readers.
   */
  numbers?: boolean;
  /**
   * `segments` only: below `sm` the strip becomes one line, "Step 2 of 5 ·
   * Location" (with the bar under it when `bar`), instead of boxes in
   * `phoneColumns` columns. For a flow whose page has its own Back.
   */
  phoneLine?: boolean;
}) {
  const index = Math.max(0, steps.findIndex((s) => s.id === current));
  const active = steps[index];
  if (variant === 'segments') {
    return <SegmentSteps steps={steps} index={index} onSelect={onSelect} canSelect={canSelect} label={label} className={className} phoneColumns={phoneColumns} showSummary={showSummary} bar={bar} numbers={numbers} phoneLine={phoneLine} />;
  }
  return (
    <nav aria-label={label} className={`min-w-0 ${className}`} data-stepper={variant}>
      <p className="md:hidden text-sm text-ink" data-stepper-compact>
        <span className="text-ink-muted">Step {index + 1} of {steps.length}</span>
        {active && <> · <span className="font-medium">{active.label}</span></>}
      </p>
      <ol
        className={variant === 'rail' ? 'hidden md:grid gap-1' : 'hidden md:flex flex-wrap items-center gap-x-6 gap-y-2'}
      >
        {steps.map((s, i) => {
          const isActive = i === index;
          const done = i < index;
          const selectable = !isActive && !!onSelect && (canSelect ? canSelect(s.id) : done);
          const body = (
            <>
              <span
                aria-hidden
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                  isActive ? 'bg-accent text-accent-fg' : done ? 'bg-accent-weak text-accent' : 'bg-neutral-bg text-ink-muted'
                }`}
              >
                {done ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={`block text-sm ${isActive ? 'font-medium text-ink' : 'text-ink-muted'}`}>{s.label}</span>
                {variant === 'rail' && s.summary && (
                  <span className="mt-0.5 block break-words text-xs text-ink-faint">{s.summary}</span>
                )}
              </span>
            </>
          );
          const shell = `flex items-start gap-2 rounded-md ${variant === 'rail' ? 'w-full px-2 py-1.5 text-left' : ''} ${
            isActive && variant === 'rail' ? 'bg-accent-weak' : ''
          }`;
          return (
            <li key={s.id} aria-current={isActive ? 'step' : undefined} title={s.title}>
              {selectable ? (
                <button
                  type="button"
                  onClick={() => onSelect!(s.id)}
                  className={`${shell} hover:bg-neutral-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
                >
                  {body}
                </button>
              ) : (
                <span className={shell}>{body}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}


/** Moves focus (and the choice) along a segment row: arrows, Home, End. */
function stepKey(e: KeyboardEvent<HTMLButtonElement>, onSelect: (id: string) => void) {
  const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  if (!(e.key in keys) && e.key !== 'Home' && e.key !== 'End') return;
  const all = Array.from(e.currentTarget.closest('ol')?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
  const at = all.indexOf(e.currentTarget);
  const next = e.key === 'Home' ? all[0] : e.key === 'End' ? all[all.length - 1] : all[at + keys[e.key]];
  if (!next) return;
  e.preventDefault();
  next.focus();
  if (next.dataset.step) onSelect(next.dataset.step);
}

function SegmentSteps({
  steps, index, onSelect, canSelect, label, className, phoneColumns, showSummary = false, bar = true, numbers = true, phoneLine = false,
}: {
  steps: StepItem[]; index: number; onSelect?: (id: string) => void; canSelect?: (id: string) => boolean; label: string; className: string; phoneColumns: 2 | 4;
  showSummary?: boolean; bar?: boolean; numbers?: boolean; phoneLine?: boolean;
}) {
  const progress = steps.length ? (index + 1) / steps.length : 1;
  return (
    <nav aria-label={label} className={`grid min-w-0 gap-2 ${className}`} data-stepper="segments">
      {phoneLine && steps[index] && (
        <p className="text-small text-ink sm:hidden" data-step-line>
          <span className="tabular-nums text-ink-muted">Step {index + 1} of {steps.length}</span>
          <span aria-hidden className="text-ink-faint"> · </span>
          <span className="font-medium">{steps[index].label}</span>
        </p>
      )}
      <ol
        className={`${phoneLine ? 'max-sm:hidden ' : ''}grid ${phoneColumns === 2 ? 'grid-cols-2 gap-x-1.5 gap-y-3' : 'grid-cols-4 gap-1.5'} md:gap-1.5 md:grid-flow-col md:grid-cols-none md:auto-cols-fr`}
      >
        {steps.map((s, i) => {
          const isActive = i === index;
          const done = i < index;
          const selectable = !!onSelect && (canSelect ? canSelect(s.id) : true);
          // A step is a segment under a 2 px top rule, not a bordered box (a
          // 1 px box with the field radius reads as a focused input), and has
          // no grey fill. The rule is the progress: the current step is the
          // only ink rule and ink label; a done step takes the strong edge
          // with a muted label (its filled number says done), and a step to
          // come the plain edge. A muted-ink rule at 2 px would read as black,
          // leaving only weight to mark "you are here".
          // In the phone 2×2 layout there is no rule at all: the second row's
          // top rules would sit between the rows and read as row dividers,
          // and the number badge (filled, ink-filled, ringed) carries the
          // step state.
          const phoneRule = phoneColumns === 2 ? 'max-sm:border-t-0 max-sm:pt-1' : '';
          const shell = `flex w-full min-w-0 items-center gap-1.5 rounded-none border-0 border-t-2 ${phoneRule} bg-transparent px-0.5 pb-1 pt-2 text-left text-xs ${
            isActive ? 'border-ink font-medium text-ink' : done ? 'border-edge-strong text-ink-muted' : 'border-edge text-ink-muted'
          }`;
          const body = (
            <>
              {!numbers && <span className="sr-only">Step {i + 1}: </span>}
              {numbers && <span
                aria-hidden
                className={`inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                  // A step to come is an outlined circle: a sunken fill is the
                  // dark card's own colour, so in dark the number would have no
                  // shape. The ring is the faint ink (dark #92939d on #1f1f23
                  // ≈ 6:1, light #666871 on white ≈ 5.7:1); the strong edge
                  // measures 1.4:1 in dark, under the 3:1 non-text minimum.
                  isActive ? 'bg-action text-action-fg' : done ? 'bg-fill-strong text-ink' : 'border border-ink-faint text-ink-muted'
                }`}
              >
                {i + 1}
              </span>}
              {showSummary ? (
                <span className="min-w-0">
                  <span className="block truncate leading-4">{s.label}</span>
                  {/* One line box at a fixed 16 px, children top-aligned, so a
                      caller's inline-flex check mark cannot grow a tile and
                      leave the row's bottom ragged. */}
                  {s.summary != null && <span className="block h-4 truncate font-normal leading-4 text-ink-muted [&>*]:align-top" data-step-summary>{s.summary}</span>}
                </span>
              ) : <span className="truncate">{s.label}</span>}
            </>
          );
          return (
            <li key={s.id} aria-current={isActive ? 'step' : undefined} className="min-w-0" title={s.title}>
              {selectable ? (
                <button
                  type="button"
                  data-step={s.id}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => onSelect!(s.id)}
                  onKeyDown={(e) => stepKey(e, onSelect!)}
                  className={`${shell} ${isActive ? '' : 'hover:text-ink'}`}
                >
                  {body}
                </button>
              ) : (
                <span className={shell}>{body}</span>
              )}
            </li>
          );
        })}
      </ol>
      {/* The segments' top rules are the progress, so a bar under them would
          draw it twice. The bar is drawn only under the phone line, where the
          boxes — and their rules — are hidden. */}
      {bar && phoneLine && (
        <div aria-hidden data-step-bar className="meter-track h-[3px] overflow-hidden rounded-full sm:hidden">
          <div className="h-full bg-ink opacity-60 transition-[width]" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
    </nav>
  );
}
