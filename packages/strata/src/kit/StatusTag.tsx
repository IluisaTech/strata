/**
 * `StatusTag` — kept out of `Surfaces.tsx` so its word map ships with the
 * screens that show a status rather than with the first paint
 * (`package.json` lists this file as free of side effects).
 */
import type { ReactNode } from 'react';
import { STATUS, type StatusState } from './status';
import { TONE_DOT, type Tone } from './Surfaces';

/** The outline twin of `TONE_DOT` (literal classes, so the build keeps them). */
const TONE_RING: Record<Tone, string> = { success: 'border-success', warning: 'border-warning', danger: 'border-danger', info: 'border-info', neutral: 'border-ink-faint', violet: 'border-violet' };

/** A state word mid-sentence: "Running" → "running"; an acronym ("OK", "CPU") stays. */
const inSentence = (w: string) => (/^[A-Z][a-z]/.test(w) ? w.charAt(0).toLowerCase() + w.slice(1) : w);

/**
 * State, as text with a dot. Never a filled pill, never uppercase, never a
 * ring: the dot carries the state at a glance and the word carries it in
 * full, at the weight of the data beside it.
 *
 * **It takes a state, not a tone.** The word and its tone come from one map
 * (`status.ts`), so "Disabled" is the same grey on every screen and nobody
 * chooses red for a state that is not a failure. `label` replaces the word
 * when the caller knows a better one ("2 of 3 running"); the tone is still
 * the state's. A server string goes through `statusOf()` first.
 */
export function StatusTag({
  state, label, spinning = false, title, className = '', inline = false, midSentence = false, hollow = false,
}: {
  /** The kit state. It picks both the word and the dot's tone; pass a server string through `statusOf()` first. */
  state: StatusState;
  /** Better words than the map's, for this one place. The tone is the state's. */
  label?: ReactNode;
  /** Draws a halo pinging out from the dot, for a state that is in motion. The dot itself stays at full strength. No animation under reduced motion. */
  spinning?: boolean;
  /** The native tooltip on the tag, such as the full time or reason behind the state. */
  title?: string;
  className?: string;
  /**
   * The tag as running text inside a sentence: no box and no size of its own,
   * so the word takes the line's type and sits on its baseline. The default
   * tag is an `inline-flex` box at `text-xs`, which reads small and high
   * inside a line of body text. The word keeps its capital, since an inline
   * tag often starts its phrase ("Overdue", "Needs attention · …").
   */
  inline?: boolean;
  /**
   * With `inline`, the tag sits mid-sentence, so the state's own word is
   * lowercased ("is running on 3 nodes"). A `label` is kept as given.
   */
  midSentence?: boolean;
  /**
   * For a thing that has not begun yet: the dot is an outline in the state's
   * tone, so "Not started" never reads as the same grey dot as an ending
   * ("Finished", "Stopped").
   */
  hollow?: boolean;
}) {
  const { tone, label: word } = STATUS[state] ?? STATUS.unknown;
  // A 1 px ring in the same 6 px box reads smaller than a filled dot; the
  // outline is drawn a pixel larger and a little heavier so the two
  // read the same size side by side.
  const dot = hollow ? `border-[1.5px] ${TONE_RING[tone]} bg-transparent` : TONE_DOT[tone];
  const size = hollow ? 'h-[7px] w-[7px]' : 'h-1.5 w-1.5';
  if (inline) {
    return (
      <span title={title} data-state={state} data-inline-tag className={`text-ink ${className}`}>
        {/* `align-middle` centres on the baseline + half the x-height of the
            parent's font, which puts the 6 px dot low beside 13 px text; 1 px
            up centres it. */}
        <span className={`relative -top-px mr-1.5 inline-block ${size} rounded-full align-middle ${dot}`} data-hollow={hollow || undefined} aria-hidden>
          {spinning && <span className={`absolute inset-0 rounded-full motion-safe:animate-ping opacity-60 ${TONE_DOT[tone]}`} />}
        </span>
        {label ?? (midSentence ? inSentence(word) : word)}
      </span>
    );
  }
  return (
    // The word is ink at
    // the body weight and the dot alone carries the tone, so a column of
    // states reads as text, not as a column of colours.
    // The word sits on the line's baseline (the dot alone is centred), so a tag beside other text, as a
    // KeyValue's value, lines up with it.
    <span title={title} data-state={state} className={`inline-flex items-baseline gap-1.5 text-xs text-ink ${className}`}>
      {/* "In motion" is a halo that pings out from the dot, never the dot
          fading — a pulsing dot is caught pale in any still frame. The dot
          stays full strength. */}
      <span className={`relative inline-flex ${size} shrink-0 self-center rounded-full ${dot}`} data-hollow={hollow || undefined} aria-hidden>
        {spinning && <span className={`absolute inset-0 rounded-full motion-safe:animate-ping opacity-60 ${TONE_DOT[tone]}`} />}
      </span>
      {label ?? word}
    </span>
  );
}


/**
 * `StatusDot` — the status idiom's dot on its own: a legend key, a device
 * row, a readout line that already says the state in words. Use it rather
 * than a local `TONE_DOT` span, so every dot has one size and sits on the
 * text's centre.
 *
 * Pass a `state` (the tone is the state's, as in `StatusTag`) or, for a
 * legend whose keys are tones, a `tone`. It is decorative unless `label`
 * names it; never let the dot alone say the state.
 */
export function StatusDot({
  state, tone, label, size = 'sm', inline = false, className = '',
}: {
  /** A kit state; the dot takes its tone. */
  state?: StatusState;
  /** A tone, when there is no state (a legend key). `state` wins. */
  tone?: Tone;
  /** Names the dot (`role="img"`) when no word beside it says the state. */
  label?: string;
  /** `sm` 6 px (beside 12–13 px text), `md` 8 px (beside a heading or a 14 px line). */
  size?: 'sm' | 'md';
  /** Sits in running text: nudged up 1 px so it centres on the x-height. */
  inline?: boolean;
  className?: string;
}) {
  const t: Tone = (state ? (STATUS[state] ?? STATUS.unknown).tone : tone) ?? 'neutral';
  const box = size === 'md' ? 'h-2 w-2' : 'h-1.5 w-1.5';
  return (
    <span
      data-status-dot={state ?? t}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`${inline ? 'relative -top-px inline-block align-middle' : 'inline-flex'} ${box} shrink-0 rounded-full ${TONE_DOT[t]} ${className}`}
    />
  );
}
