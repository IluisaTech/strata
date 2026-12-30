/**
 * `TimelineLanes` — a few lanes of bars over time (a queue's reserved start
 * and backfill, a run's timeline, a CI job waterfall, a case timeline). A
 * `LineChart` sibling for *spans*, not a
 * Gantt editor: nothing is dragged.
 *
 * - **Bars** take their tone from a state word by the unit-grid colour rule
 *   (see `UnitGrid`): running is ok, a transition violet, finished neutral,
 *   failing bad. A full-size bar is a tint with a border in its tone. The
 *   chart palette never stands for a state.
 * - **`planned`** draws a dashed outline with no fill: a reserved start, a
 *   request refused for having no time limit. **`live`** draws the bar's
 *   open end dashed: it is still going.
 * - **Lines** cross every lane: `now` (dashed, faint), `reserved` (a solid
 *   ink line, "the head request starts here") and `mark` (dotted).
 * - **x** is a clock (`time`, epoch ms) or time since a start (`elapsed`,
 *   ms), which the preset `AttemptWaterfall` uses.
 *
 * Every bar is said in words ("eval-mmlu, running, 13:10 to 13:50"), and with
 * `onSelect` every bar is a button; colour is never the only sign.
 */
import type { CSSProperties } from 'react';
import { STATUS } from './status';
import { statusOf } from './statusOf';
import type { Tone } from './Surfaces';
import { resolveUnit } from './UnitGrid';
import { linearTicks } from './charts/axis';
import { timeTicks } from './charts/scale';
import { formatTimeTick } from './charts/format';

export interface TimelineBar {
  id: string;
  /** Start and end, in x units (epoch ms for `time`, ms since start for `elapsed`). */
  from: number;
  to: number;
  /** Written in the bar (or after it when the bar is short): "train-classifier · stops 14:20". */
  label?: string;
  /** The bar's name for assistive technology, when `label` is more than a name. */
  name?: string;
  /** A status word; its tone follows the unit-grid rule. Defaults to `running`. */
  state?: string;
  /** A tone that beats the state's (CI's running job is violet: in transition). */
  tone?: Tone;
  /** The word said for the state, when the map's is wrong here ("Reserved", "Refused"). */
  word?: string;
  /** Not started: a dashed outline, no fill. */
  planned?: boolean;
  /** Still going: the open end is dashed. */
  live?: boolean;
}

export interface TimelineLane {
  id: string;
  /** "running", "head", "backfill", "1 · anthropic". */
  label: string;
  bars: TimelineBar[];
}

export interface TimelineLine {
  at: number;
  /** "now", "14:20". */
  label: string;
  /** `now`: dashed, faint; `reserved`: solid ink; `mark`: dotted. */
  kind?: 'now' | 'reserved' | 'mark';
  /** Said in the description: "Reserved start for train-summarizer". */
  name?: string;
}

const BAR_FILL: Record<Tone, string> = {
  success: 'bg-success-bg border-success-border text-success',
  warning: 'bg-warning-bg border-warning-border text-warning',
  danger: 'bg-danger-bg border-danger-border text-danger',
  info: 'bg-info-bg border-info-border text-info',
  neutral: 'bg-neutral-bg border-neutral-border text-ink-muted',
  violet: 'bg-violet-bg border-violet-border text-violet',
};
const BAR_PLANNED: Record<Tone, string> = {
  success: 'border-dashed border-success-border text-success',
  warning: 'border-dashed border-warning-border text-warning',
  danger: 'border-dashed border-danger-border text-danger',
  info: 'border-dashed border-info-border text-info',
  neutral: 'border-dashed border-edge-strong text-ink-muted',
  violet: 'border-dashed border-violet-border text-violet',
};
const LINE: Record<NonNullable<TimelineLine['kind']>, string> = {
  now: 'border-l border-dashed border-ink-faint',
  reserved: 'border-l-2 border-ink',
  mark: 'border-l border-dotted border-ink-muted',
};

/** "420 ms", "1.2 s", "3 min 20 s", "2 h 05 min". */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms)) return '—';
  const a = Math.abs(ms);
  if (a < 1000) return `${Math.round(ms)} ms`;
  if (a < 60_000) return `${(ms / 1000).toFixed(a < 10_000 ? 1 : 0)} s`;
  if (a < 3_600_000) {
    const m = Math.floor(a / 60_000);
    const s = Math.round((a % 60_000) / 1000);
    return s ? `${m} min ${s} s` : `${m} min`;
  }
  const h = Math.floor(a / 3_600_000);
  const m = Math.round((a % 3_600_000) / 60_000);
  return m ? `${h} h ${String(m).padStart(2, '0')} min` : `${h} h`;
}

/** A bar's tone and word. */
export function barLook(b: Pick<TimelineBar, 'state' | 'tone' | 'word'>): { tone: Tone; word: string } {
  const r = resolveUnit(b.state ?? 'running');
  const word = b.word ?? (b.state ? STATUS[statusOf(b.state)].label : r.word);
  return { tone: b.tone ?? r.tone, word };
}

export function TimelineLanes({
  title, lanes, x = 'time', domain, lines = [], timeZone, formatX, hideTitle = false,
  onSelect, selectedId, maxTicks = 5, className = '',
}: {
  /** The figure's name: "us-central1 · 8 × H100 · next 6 hours". */
  title: string;
  lanes: TimelineLane[];
  x?: 'time' | 'elapsed';
  /** The span the axis covers; defaults to every bar and line. */
  domain?: [number, number];
  lines?: TimelineLine[];
  timeZone?: string;
  /** Writes an x value in words and on the axis. */
  formatX?: (v: number) => string;
  /** The title is the caller's heading already. */
  hideTitle?: boolean;
  /** Makes every bar a button. */
  onSelect?: (bar: TimelineBar, lane: TimelineLane) => void;
  selectedId?: string | null;
  maxTicks?: number;
  className?: string;
}) {
  const all = lanes.flatMap((l) => l.bars);
  const xs = [...all.flatMap((b) => [b.from, b.to]), ...lines.map((l) => l.at)];
  const d0 = domain?.[0] ?? (xs.length ? Math.min(...xs) : 0);
  const d1Raw = domain?.[1] ?? (xs.length ? Math.max(...xs) : 1);
  const d1 = d1Raw > d0 ? d1Raw : d0 + 1;
  const span = d1 - d0;
  const at = (v: number) => Math.min(100, Math.max(0, ((v - d0) / span) * 100));

  let ticks: number[];
  let tickText: (v: number) => string;
  if (x === 'time') {
    const t = timeTicks(d0, d1, maxTicks, timeZone);
    ticks = t.ticks;
    tickText = formatX ?? ((v) => formatTimeTick(v, t.step, timeZone));
  } else {
    ticks = linearTicks(d0, d1, maxTicks);
    tickText = formatX ?? ((v) => (v === 0 ? '0' : formatDuration(v)));
  }
  const words = formatX ?? (x === 'time' ? tickText : formatDuration);
  ticks = ticks.filter((v) => v >= d0 && v <= d1);

  const described = lines.map((l) => `${l.name ?? l.label}: ${words(l.at)}`).join('. ');

  return (
    <figure className={`relative m-0 min-w-0 ${className}`} data-timeline-lanes>
      {!hideTitle && <figcaption className="mb-2 text-sm font-medium text-ink">{title}</figcaption>}
      <div className="relative">
        {/* The line labels sit above the lanes. */}
        <div aria-hidden className={`relative ml-20 sm:ml-28 ${lines.length > 0 ? 'h-5' : 'h-1'}`}>
          {lines.map((l) => {
            const p = at(l.at);
            return (
              <span
                key={`${l.kind ?? 'mark'}-${l.at}`}
                className={`absolute top-0 whitespace-nowrap text-xs tabular-nums ${l.kind === 'reserved' ? 'font-medium text-ink' : 'text-ink-muted'} ${p > 85 ? '-translate-x-full pr-1' : 'pl-1'}`}
                style={{ left: `${p}%` }}
              >
                {l.label}
              </span>
            );
          })}
        </div>
        <ul aria-label={title} className="m-0 list-none p-0">
          {lanes.map((lane) => (
            <li key={lane.id} className="grid h-8 grid-cols-[5rem_minmax(0,1fr)] items-center sm:grid-cols-[7rem_minmax(0,1fr)]">
              <span className="truncate pr-2 text-xs text-ink-muted">{lane.label}</span>
              <ul aria-label={lane.label} className="relative m-0 h-full list-none border-b border-edge p-0">
                {lane.bars.map((b) => {
                  const { tone, word } = barLook(b);
                  const left = at(b.from);
                  const width = Math.max(0.6, at(b.to) - left);
                  const outside = !!b.label && width < 22 && left + width < 62;
                  const said = `${b.name ?? b.label ?? lane.label}, ${word.toLowerCase()}, ${words(b.from)} to ${b.live ? 'now' : words(b.to)}`;
                  const look = `${b.planned ? BAR_PLANNED[tone] : BAR_FILL[tone]} absolute top-1.5 flex h-5 items-center overflow-hidden rounded border px-1.5 text-xs`;
                  const style: CSSProperties = { left: `${left}%`, width: `${width}%`, ...(b.live ? { borderRightStyle: 'dashed', borderRightWidth: 2 } : {}) };
                  const inner = !outside && b.label ? <span aria-hidden className="truncate">{b.label}</span> : null;
                  const selected = selectedId != null && selectedId === b.id;
                  return (
                    <li key={b.id} className="contents" data-bar={b.id} data-tone={tone} data-planned={b.planned || undefined}>
                      {onSelect ? (
                        <button
                          type="button"
                          aria-label={said}
                          aria-pressed={selected}
                          onClick={() => onSelect(b, lane)}
                          className={`${look} cursor-pointer text-left focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${selected ? 'outline outline-2 outline-offset-1 outline-accent' : ''}`}
                          style={style}
                        >
                          {inner}
                        </button>
                      ) : (
                        <span className={look} style={style} title={said}>
                          <span className="sr-only">{said}</span>
                          {inner}
                        </span>
                      )}
                      {outside && (
                        <span aria-hidden className="absolute top-1.5 flex h-5 items-center whitespace-nowrap pl-1.5 text-xs text-ink-muted" style={{ left: `${left + width}%` }}>
                          {b.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        {/* The lines cross every lane. */}
        <div aria-hidden className="pointer-events-none absolute bottom-0 left-20 right-0 top-0 sm:left-28">
          {lines.map((l) => (
            <span key={`${l.kind ?? 'mark'}-${l.at}`} data-line={l.kind ?? 'mark'} className={`absolute bottom-0 top-0 ${LINE[l.kind ?? 'mark']}`} style={{ left: `${at(l.at)}%` }} />
          ))}
        </div>
      </div>
      <div aria-hidden className="relative ml-20 h-5 sm:ml-28">
        {ticks.map((t) => {
          const p = at(t);
          return (
            <span key={t} className={`absolute top-1 whitespace-nowrap text-xs tabular-nums text-ink-faint ${p > 92 ? '-translate-x-full' : p < 4 ? '' : '-translate-x-1/2'}`} style={{ left: `${p}%` }}>
              {tickText(t)}
            </span>
          );
        })}
      </div>
      {described && <p className="sr-only">{described}</p>}
    </figure>
  );
}

/** One provider attempt of a request. */
export interface Attempt {
  id: string;
  /** "anthropic", "openai · gpt-5". */
  provider: string;
  /** Since the request arrived, in ms. */
  startMs: number;
  durationMs: number;
  /** The status code or the provider's word: 200, 429, "timeout". */
  status: number | string;
  /** Defaults from `status`: 2xx answered, anything else failed; `running` is in flight. */
  outcome?: 'answered' | 'failed' | 'running';
}

/** An attempt's outcome: 2xx answered, any other code or word failed. */
export function attemptOutcome(a: Pick<Attempt, 'status' | 'outcome'>): 'answered' | 'failed' | 'running' {
  if (a.outcome) return a.outcome;
  const n = typeof a.status === 'number' ? a.status : Number(a.status);
  return Number.isFinite(n) && n >= 200 && n < 300 ? 'answered' : 'failed';
}

/**
 * The attempt waterfall: one lane per provider
 * attempt on a shared elapsed axis, the bar written "429 · 420 ms", toned by
 * outcome. A preset on `TimelineLanes`.
 */
export function AttemptWaterfall({
  attempts, title = 'Attempts', hideTitle, onSelect, selectedId, className,
}: {
  attempts: Attempt[];
  title?: string;
  hideTitle?: boolean;
  onSelect?: (attempt: Attempt) => void;
  selectedId?: string | null;
  className?: string;
}) {
  const end = Math.max(1, ...attempts.map((a) => a.startMs + a.durationMs));
  const lanes: TimelineLane[] = attempts.map((a, i) => {
    const o = attemptOutcome(a);
    return {
      id: a.id,
      label: `${i + 1} · ${a.provider}`,
      bars: [{
        id: a.id,
        from: a.startMs,
        to: a.startMs + a.durationMs,
        label: `${a.status} · ${formatDuration(a.durationMs)}`,
        name: `Attempt ${i + 1}, ${a.provider}, ${a.status}, ${formatDuration(a.durationMs)}`,
        tone: o === 'answered' ? 'success' : o === 'running' ? 'violet' : 'danger',
        word: o === 'answered' ? 'Answered' : o === 'running' ? 'In flight' : 'Failed',
        live: o === 'running',
      }],
    };
  });
  return (
    <TimelineLanes
      title={title}
      hideTitle={hideTitle}
      lanes={lanes}
      x="elapsed"
      domain={[0, end]}
      onSelect={onSelect ? (b) => { const a = attempts.find((t) => t.id === b.id); if (a) onSelect(a); } : undefined}
      selectedId={selectedId}
      className={className}
    />
  );
}
