/**
 * `ConfigSummary` — what you are about to get, kept in view while you choose
 * it.
 *
 * Good configurators keep the running total beside the choices and end in a
 * summary with the cost. Here it is one quiet strip that sticks to the bottom of the
 * scrolling form: the headline ("16 H100s"), the shape in words, a dot-status
 * verdict ("Can start now"), the cost on the right when there is one, and room
 * for a meter (use against the grant).
 *
 * It announces changes politely (`aria-live="polite"`), has no shadow (it is
 * part of the page, not floating), and uses the raised surface and the edge.
 */
import type { ReactNode } from 'react';
import { TONE_DOT, type Tone } from './Surfaces';

export function ConfigSummary({
  headline, detail, status, aside, children, sticky = true, label = 'Summary', className = '',
}: {
  /** The thing, in a few words: "16 H100s". */
  headline: ReactNode;
  /** The shape as a sentence: "2 nodes × 8 GPUs · same script on every node". */
  detail?: ReactNode;
  /** A verdict with its tone: { tone: 'success', text: 'Can start now' }. */
  status?: { tone: Tone; text: ReactNode };
  /** Right-hand column: the cost, or why there is none. */
  aside?: ReactNode;
  /** Anything that belongs under the verdict, e.g. a grant meter. */
  children?: ReactNode;
  /** Stick to the bottom of the scrolling container. */
  sticky?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      aria-live="polite"
      className={`${sticky ? 'sticky bottom-0 z-10' : ''} rounded-lg border border-edge bg-raised px-4 py-3 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <div className="text-base font-semibold text-ink tabular-nums">{headline}</div>
          {detail && <div className="mt-0.5 text-xs text-ink-muted tabular-nums">{detail}</div>}
          {status && (
            // The dot sits on the first line when the status wraps.
            <div className="mt-1.5 flex items-start gap-1.5 text-xs text-ink">
              <span aria-hidden className={`mt-1 h-2 w-2 shrink-0 rounded-full ${TONE_DOT[status.tone]}`} />
              <span>{status.text}</span>
            </div>
          )}
        </div>
        {aside && <div className="min-w-0 text-right text-sm tabular-nums max-sm:w-full max-sm:text-left">{aside}</div>}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </section>
  );
}

/**
 * One editable part of a summary sentence: "Runs **python train.py** on
 * **1× H100**". Choosing it opens that part's control (`aria-expanded`,
 * `aria-controls`); the dotted underline says it can be changed without
 * making the sentence a row of buttons.
 */
export function SummaryPart({
  children, onClick, expanded, controls, label,
}: {
  children: ReactNode;
  onClick: () => void;
  expanded?: boolean;
  /** The id of the control it opens. */
  controls?: string;
  /** An accessible name when the visible words are not enough: "Change the command". */
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      aria-controls={controls}
      aria-label={label}
      className={`rounded-sm text-left font-medium text-ink underline decoration-dotted underline-offset-4 hover:decoration-accent max-sm:py-2.5 ${expanded ? 'decoration-accent' : 'decoration-ink-faint'}`}
    >
      {children}
    </button>
  );
}
