/**
 * `StatusBar` — how many of a set are in each state, as one horizontal bar of
 * proportional segments (a pie chart laid flat) with a legend of dot + word +
 * count under it.
 *
 * Anything that counts a set by state (a rollout, a fleet's health, a run's
 * steps) draws it here.
 *
 * Rules it keeps:
 *  - **The tone is the state's** (`statusOf` → `STATUS`), exactly as a
 *    `StatusTag` would draw it. A caller passes a state or a server word,
 *    never a colour.
 *  - **Colour never carries the meaning alone.** Every segment has an
 *    accessible name ("2 blocked of 16"), and the legend says the word and
 *    the count beside each dot. Segments are parted by a hairline gap, so two
 *    neighbours of one tone still read as two.
 *  - **A zero is not a sliver.** A segment with no members is left out of the
 *    bar; the legend shows it only when `showZero` asks it to.
 *  - **Choosing a segment** (`onSelect`) filters something else on the page.
 *    The legend entries are the keyboard targets (one per state, with
 *    `aria-pressed`); the bar's segments answer the pointer and carry the same
 *    names for a screen reader.
 *
 * It constructs nothing at import and is not in the kit's `sideEffects`, so
 * it ships only with the screens that draw it.
 */
import type { ReactNode } from 'react';
import { STATUS, type StatusState } from './status';
import { statusOf } from './statusOf';
import { TONE_DOT } from './Surfaces';

export interface StatusBarSegment {
  /** A kit state or a server's word for one (`up_to_date`, `blocked`); `statusOf` maps it. */
  state: string;
  count: number;
  /** Better words than the state's own ("Up to date"). The tone stays the state's. */
  label?: string;
  /** The kit state whose tone the segment takes, when the word's own mapping is wrong for this context. */
  tone?: StatusState;
  /**
   * `hatched`: the tone's own token, striped with the panel token — a second strength of one tone
   * (Degraded beside Blocked, both warning) without a new colour.
   */
  pattern?: 'hatched';
  /** The phone legend's word, after the count ("2 attention"). Default: the label in lower case. */
  short?: string;
}

/** Stripes of the panel token over the segment's tone token: tokens only, no new colour. */
const HATCH = { backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 3px, color-mix(in srgb, var(--bg-surface) 55%, transparent) 3px 5px)' };

function toneState(state: string, tone?: StatusState): StatusState {
  return tone ?? statusOf(state);
}

function wordOf(seg: StatusBarSegment): string {
  return seg.label ?? STATUS[toneState(seg.state, seg.tone)].label;
}

/** "2 blocked of 16": the segment's accessible name and the bar's tooltip. */
/** "Up to date 12 of 16": it starts with the words on screen ("Up to date 12"), so a voice command naming them hits it. */
function segmentName(seg: StatusBarSegment, total: number): string {
  return `${wordOf(seg)} ${seg.count} of ${total}`;
}

export function StatusBar({
  segments, total: totalProp, label, legend = true, showZero = false, size = 'md',
  selected = null, onSelect, className = '', legendExtra, phone,
}: {
  /** One entry per state with its count, in the order the bar and the legend draw them. A zero-count segment is left out of the bar. */
  segments: StatusBarSegment[];
  /** Defaults to the sum of the counts. */
  total?: number;
  /** What is being counted, for assistive technology ("Rollout of 16 products"). */
  label: string;
  /** `false`: the bar alone (a card). The bar's names still say every count. */
  legend?: boolean;
  /** Show zero-count states in the legend (never in the bar). */
  showZero?: boolean;
  /** `sm` for a card, `md` under a page heading. */
  size?: 'sm' | 'md';
  /** The chosen segment's `state`, when the bar drives a filter. */
  selected?: string | null;
  /** Choosing the chosen segment again passes `null` (show everything). */
  onSelect?: (state: string | null) => void;
  /**
   * A control at the end of the legend's row, such as a related filter
   * ("Alerts 2"). Putting it in the legend rather than beside the bar lets the
   * bar span its card.
   */
  legendExtra?: ReactNode;
  /**
   * `compact`: below `sm` the legend is one line of dots and counts for the
   * states that have members, and each word moves into the entry's accessible
   * name and tooltip, so a long legend does not wrap. From `sm` up it is the
   * full legend.
   */
  phone?: 'compact';
  className?: string;
}) {
  const sum = segments.reduce((n, s) => n + Math.max(0, s.count), 0);
  const total = Math.max(totalProp ?? sum, sum);
  const drawn = segments.filter((s) => s.count > 0);
  const listed = showZero ? segments : drawn;
  const height = size === 'sm' ? 'h-1.5' : 'h-2.5';
  const choose = (state: string) => onSelect?.(selected === state ? null : state);

  return (
    <div data-status-bar className={`relative min-w-0 ${className}`}>
      {total === 0 ? (
        <div className={`${height} w-full rounded-sm bg-sunken`} role="img" aria-label={`${label}: none`} />
      ) : (
        <ul aria-label={label} className={`flex ${height} w-full gap-px overflow-hidden rounded-sm`}>
          {drawn.map((seg) => {
            const name = segmentName(seg, total);
            const tone = STATUS[toneState(seg.state, seg.tone)].tone;
            // The unchosen segments dim only to 85%, which keeps the colour
            // (lower reads as disabled pastel beside full-strength dots); the
            // legend's underline carries the selection.
            const dim = selected && selected !== seg.state ? 'opacity-[0.85]' : '';
            return (
              <li key={seg.state} data-segment={seg.state} data-count={seg.count}
                className={`min-w-[2px] ${TONE_DOT[tone]} ${dim}`} data-pattern={seg.pattern}
                style={{ flexGrow: seg.count, flexBasis: 0, ...(seg.pattern === 'hatched' ? HATCH : null) }}
                title={name}>
                {onSelect ? (
                  <button type="button" tabIndex={-1} aria-label={name} aria-pressed={selected === seg.state}
                    onClick={() => choose(seg.state)} className="block h-full w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent" />
                ) : <span className="sr-only">{name}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {legend && (listed.length > 0 || legendExtra != null) && (
        <ul aria-label={`${label}, by state`} data-legend-phone={phone} className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:gap-x-4 ${phone === 'compact' ? 'max-sm:flex-nowrap max-sm:overflow-hidden' : ''}`}>
          {listed.map((seg) => {
            const tone = STATUS[toneState(seg.state, seg.tone)].tone;
            const compact = phone === 'compact';
            const body = (
              <>
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT[tone]}`} aria-hidden />
                {/* One order at every width, word then count ("Needs
                    attention 2"). A phone takes the segment's `short` word
                    when it has one. */}
                {/* Word and count are one run, so a chosen state's underline
                    is one line, not two broken at the flex gap. */}
                <span data-legend-label className={selected === seg.state && onSelect && seg.count > 0 ? 'underline decoration-ink decoration-2 underline-offset-4' : undefined}>
                  <span className={`text-ink-muted ${compact ? 'max-sm:sr-only' : ''}`} data-legend-word>
                    <span className={seg.short ? 'max-sm:hidden' : undefined}>{wordOf(seg)}</span>
                    {seg.short && <span className="sm:hidden">{capFirst(seg.short)}</span>}
                  </span>
                  {' '}<span className="tabular-nums font-medium text-ink">{seg.count}</span>
                </span>
              </>
            );
            return (
              <li key={seg.state} className={`min-w-0 ${compact && seg.count === 0 ? 'max-sm:hidden' : ''}`}
                title={compact ? wordOf(seg) : undefined}>
                {onSelect && seg.count > 0 ? (
                  <button type="button" aria-label={segmentName(seg, total)} aria-pressed={selected === seg.state}
                    onClick={() => choose(seg.state)}
                    // The chosen state is underlined (on the label run), as a
                    // chosen tab is, rather than boxed. 24 px high: the
                    // smallest target a pointer should have to hit.
                    className="inline-flex min-h-6 items-center gap-1.5 rounded-sm px-1 -mx-1 hover:bg-sunken focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    {body}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5">{body}</span>
                )}
              </li>
            );
          })}
          {/* A kit Button here would keep its size's 12 px padding (a
              caller's `px-1` loses to `px-3` in the stylesheet's order) and
              sit wider apart than the legend's 16 px gap, so it takes the
              legend items' own box: 4 px padding hung by 4 px. */}
          {legendExtra != null && <li className="min-w-0 [&>button]:!-mx-1 [&>button]:!px-1" data-legend-extra>{legendExtra}</li>}
        </ul>
      )}
    </div>
  );
}

function capFirst(word: string): string {
  return word ? word[0].toUpperCase() + word.slice(1) : word;
}
