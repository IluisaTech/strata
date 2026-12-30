/**
 * `ReleaseCell` — where a release is, per stage, as a pip (an "All releases"
 * matrix, an environment card's version chips).
 *
 * One cell says what a stage does with one release, in a word and a look:
 *
 *  - **Running**: every environment on the stage runs it (the ok tint);
 *  - **Some**: some of the stage's environments run it (the amber tint);
 *  - **Waiting**: it waits for an approval, a window or a pin (the violet
 *    tint);
 *  - **Promoting**: it is moving onto the stage now (a violet outline);
 *
 *  - **Before**: the stage ran it before (a hatch, no tone);
 *  - **none**: the stage never ran it (an em dash).
 *
 * The word is always there (beside the look on a wide screen, as a glyph and
 * screen-reader text on a phone), so colour is never the only sign.
 * `ReleaseChips` is an environment card's "payments 1.3.2 · invoices 2.0.4 · +1";
 * `ReleaseLegend` is the line under a matrix.
 */
import type { CSSProperties, ReactNode } from 'react';

export type ReleaseState = 'running' | 'some' | 'waiting' | 'promoting' | 'before' | 'none';

const LOOK: Record<ReleaseState, string> = {
  running: 'border-success-border bg-success-bg text-success font-semibold',
  some: 'border-warning-border bg-warning-bg text-warning font-semibold',
  waiting: 'border-violet-border bg-violet-bg text-violet font-semibold',
  promoting: 'border-violet-border bg-panel text-violet font-semibold',
  before: 'border-edge text-ink-faint',
  none: 'border-transparent text-ink-faint',
};
const WORD: Record<ReleaseState, string> = {
  running: 'Running', some: 'Some', waiting: 'Waiting', promoting: 'Promoting', before: 'Before', none: 'Not here',
};
/** What a phone shows in place of the word (the word stays for a screen reader). */
const GLYPH: Record<ReleaseState, string> = {
  running: '●', some: '◐', waiting: '…', promoting: '→', before: '', none: '—',
};
const HATCH: CSSProperties = {
  backgroundImage: 'repeating-linear-gradient(135deg, var(--border-subtle) 0 2px, transparent 2px 6px)',
};

/** The cell's word, or the caller's: `{ waiting: 'Needs you' }`. */
export function releaseWord(state: ReleaseState, words?: Partial<Record<ReleaseState, string>>): string {
  return words?.[state] ?? WORD[state];
}

export function ReleaseCell({
  state, stage, words, size = 'md', className = '',
}: {
  state: ReleaseState;
  /** The stage's name, said before the word: "prod: waiting". */
  stage?: string;
  /** This matrix's words for a state. */
  words?: Partial<Record<ReleaseState, string>>;
  /** `sm`: a legend swatch; `md`: a matrix cell that fills its column. */
  size?: 'sm' | 'md';
  className?: string;
}) {
  const word = releaseWord(state, words);
  const said = stage ? `${stage}: ${word.toLowerCase()}` : word;
  const box = size === 'sm' ? 'h-3.5 w-6' : 'h-5 w-full min-w-[1.75rem]';
  return (
    <span
      data-release-cell={state}
      title={said}
      className={`relative inline-flex ${box} items-center justify-center rounded border text-xs ${LOOK[state]} ${className}`}
      style={state === 'before' ? HATCH : undefined}
    >
      {size === 'md' ? (
        <>
          <span aria-hidden className="sm:hidden">{GLYPH[state]}</span>
          {stage && <span className="sr-only">{stage}: </span>}
          <span className="sr-only sm:not-sr-only">{state === 'none' ? <><span aria-hidden>—</span><span className="sr-only">{word}</span></> : word.toLowerCase()}</span>
        </>
      ) : (
        <span className="sr-only">{said}</span>
      )}
    </span>
  );
}

/** The line under a matrix: a swatch and the word for each state shown. */
export function ReleaseLegend({
  states = ['running', 'some', 'waiting', 'promoting', 'before'], words, className = '',
}: {
  states?: ReleaseState[];
  words?: Partial<Record<ReleaseState, string>>;
  className?: string;
}) {
  return (
    <ul aria-label="Release states" className={`relative m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs text-ink-muted ${className}`}>
      {states.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-flex"><ReleaseCell state={s} size="sm" words={words} /></span>
          {releaseWord(s, words).toLowerCase()}
        </li>
      ))}
    </ul>
  );
}

export interface ReleaseChip {
  /** The app or product: "payments". Omit on a page that is already about one app. */
  name?: string;
  version: string;
  /** Marks a chip that is not simply running: waiting, promoting. */
  state?: ReleaseState;
  /** Opens the release. */
  href?: string;
}

/** Version chips, at most `max`, then "+N" (an environment card's versions line). */
export function ReleaseChips({
  releases, max = 2, label, className = '',
}: {
  releases: ReleaseChip[];
  max?: number;
  /** The group's name: "Versions in staging". */
  label?: string;
  className?: string;
}) {
  const shown = releases.slice(0, max);
  const more = releases.length - shown.length;
  const chip = 'inline-flex max-w-full items-center gap-1 truncate rounded-sm bg-sunken px-1.5 py-px text-xs tabular-nums text-ink-muted';
  const body = (r: ReleaseChip): ReactNode => (
    <>
      {r.state && r.state !== 'running' && r.state !== 'none' && (
        <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${r.state === 'waiting' ? 'bg-warning' : r.state === 'promoting' ? 'bg-violet' : r.state === 'some' ? 'bg-success' : 'bg-ink-faint'}`} />
      )}
      {r.name ? `${r.name} ${r.version}` : r.version}
      {r.state && r.state !== 'running' && r.state !== 'none' && <span className="sr-only">, {releaseWord(r.state).toLowerCase()}</span>}
    </>
  );
  return (
    <span role={label ? 'group' : undefined} aria-label={label} className={`relative inline-flex min-w-0 flex-wrap gap-1 ${className}`}>
      {shown.map((r) => (r.href
        ? <a key={`${r.name}@${r.version}`} href={r.href} className={`${chip} no-underline hover:text-ink`}>{body(r)}</a>
        : <span key={`${r.name}@${r.version}`} className={chip}>{body(r)}</span>))}
      {more > 0 && <span className={chip} title={releases.slice(max).map((r) => (r.name ? `${r.name} ${r.version}` : r.version)).join(', ')}>+{more}<span className="sr-only"> more</span></span>}
    </span>
  );
}
