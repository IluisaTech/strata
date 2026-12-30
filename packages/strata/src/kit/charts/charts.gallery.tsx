/**
 * Gallery specimens for the time-series charts: `LineChart`, `Scrubber` and
 * `Sparkline` — a capacity simulator, eval curves, a checkpoint calculator and
 * a run's benchmark rows. The data is an example.
 *
 * Registered by `gallery.tsx` (`...CHART_STORY_ENTRIES` in `ENTRIES`).
 */
import { useMemo, useState } from 'react';
import type { Entry } from '../gallery';
import { LineChart } from './LineChart';
import { Scrubber } from './Scrubber';
import { Sparkline } from './TimeSeriesChart';
import type { ChartMarker, LineSeries } from './lineModel';

/** "1 h 30 min", "16 min", "6 h". */
export function formatMinutes(m: number): string {
  const v = Math.round(m);
  const h = Math.floor(v / 60);
  const mm = v % 60;
  if (h === 0) return `${mm} min`;
  return mm === 0 ? `${h} h` : `${h} h ${mm} min`;
}

// ---------------------------------------------------------------------------
// Capacity: nodes held over a run, stacked by state, with events and a playhead
// ---------------------------------------------------------------------------

const CAP_STEP = 10;
/** The run ends at 6 h 18; the axis stops one bucket after the last sample, at 7 h. */
const CAP_X = Array.from({ length: 42 }, (_, i) => i * CAP_STEP);

/** Training, joining (checking, restarting) and billed while waiting, per 10-minute bucket. */
function capacityAt(t: number): { training: number; joining: number; waiting: number; free: number } {
  const free = t < 70 ? 17 : t < 150 ? 19 : t >= 260 && t < 330 ? 19 : 20;
  if (t < 20) return { training: 0, joining: 17, waiting: 0, free };
  if (t < 70) return { training: 17, joining: 0, waiting: 0, free };
  if (t < 100) return { training: 17, joining: 2, waiting: 0, free };
  if (t < 150) return { training: 19, joining: 0, waiting: 0, free };
  if (t < 170) return { training: 19, joining: 0, waiting: 1, free };
  if (t < 260) return { training: 20, joining: 0, waiting: 0, free };
  if (t < 280) return { training: 0, joining: 19, waiting: 0, free };
  if (t < 330) return { training: 19, joining: 0, waiting: 0, free };
  if (t < 340) return { training: 19, joining: 1, waiting: 0, free };
  if (t < 380) return { training: 20, joining: 0, waiting: 0, free };
  return { training: 0, joining: 0, waiting: 0, free };
}

const CAP = CAP_X.map(capacityAt);
export const CAPACITY_SERIES: LineSeries[] = [
  { id: 'training', label: 'Training', values: CAP.map((c) => c.training), tone: 'info' },
  { id: 'joining', label: 'Checking, joining, restarting', values: CAP.map((c) => c.joining), tone: 'violet' },
  { id: 'waiting', label: 'Billed, waiting for the rest', values: CAP.map((c) => c.waiting), tone: 'danger' },
  { id: 'target', label: 'Target', values: CAP.map(() => 20), reference: true, endLabel: 'target 20' },
  { id: 'minimum', label: 'Minimum', values: CAP.map(() => 16), reference: true, endLabel: 'minimum 16' },
  { id: 'free', label: 'Free in this switch group', values: CAP.map((c) => c.free), reference: true, endLabel: '' },
];
export const CAPACITY_MARKERS: ChartMarker[] = [
  { x: 20, label: 'training starts' },
  { x: 260, label: 'node lost', tone: 'danger' },
  { x: 378, label: 'done 6 h 18' },
];

export function CapacityDemo() {
  const [t, setT] = useState(90);
  const c = capacityAt(Math.floor(t / CAP_STEP) * CAP_STEP);
  const status = c.training + c.joining + c.waiting === 0
    ? (t < 20 ? 'Preparing' : 'Done')
    : `Running on ${c.training} of 20${c.joining ? ` · ${c.joining} joining` : ''}${c.waiting ? ` · ${c.waiting} billed, waiting` : ''}`;
  return (
    <div className="grid gap-3">
      <LineChart
        as="h4"
        title="Nodes held"
        x={{ kind: 'linear', values: CAP_X, format: formatMinutes, ticks: [0, 60, 120, 180, 240, 300, 360, 420] }}
        domain={[0, 420]}
        series={CAPACITY_SERIES}
        curve="step"
        stacked
        markers={CAPACITY_MARKERS}
        playhead={t}
        onPlayhead={setT}
        formatValue={(v) => `${v} nodes`}
        formatAxis={(v) => String(v)}
        height="lg"
      />
      <Scrubber label="Time in the run" value={t} onChange={setT} min={0} max={410} step={CAP_STEP} format={formatMinutes} play={{ durationMs: 9000 }} />
      <p className="text-small text-ink tabular-nums" aria-live="off">{status}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Eval curves: score by training tokens, with 95 % bands and chosen checkpoints
// ---------------------------------------------------------------------------

const TOKENS = [0.4, 0.8, 1.2, 1.6];
const band = (vals: (number | null)[], ci: number) => ({
  lower: vals.map((v) => (v == null ? null : v - ci)),
  upper: vals.map((v) => (v == null ? null : v + ci)),
});
const RUN14 = [10.3, 17.5, 19.1, 22.5];
const RUN15 = [12.8, 19.6, 21.6, 23.6];
/** run-16's 1.2T eval is still running (41 of 89 tasks): a partial score with a wider interval, drawn pending. */
const RUN16 = [12.9, 21.3, 25.1, null];
export const EVAL_SERIES: LineSeries[] = [
  { id: 'run-14', label: 'run-14 base recipe', values: RUN14, band: band(RUN14, 8.7), marked: [0, 1, 2, 3] },
  { id: 'run-15', label: 'run-15 new data mix', values: RUN15, band: band(RUN15, 8.8), marked: [0, 1, 2, 3] },
  {
    id: 'run-16', label: 'run-16 longer warmup', values: RUN16, marked: [0, 1], pendingFrom: 2,
    band: { lower: [4.4, 12.8, 12.5, null], upper: [21.4, 29.8, 37.7, null] },
  },
];
const tokens = (v: number) => `${Number(v.toFixed(2))}T`;
const pct = (v: number) => `${v.toFixed(1)}%`;

export function EvalCurvesDemo() {
  return (
    <LineChart
      as="h4"
      title="Terminal-Bench 2.1 · pass rate"
      x={{ kind: 'linear', values: TOKENS, format: tokens, label: 'Training tokens' }}
      domain={[0.2, 1.6]}
      series={EVAL_SERIES}
      formatValue={pct}
      formatAxis={(v) => `${v}%`}
      markers={[{ x: 1.2, label: 'Running · 41 of 89 tasks', tone: 'info' }]}
    />
  );
}

// ---------------------------------------------------------------------------
// Checkpoint interval: time lost against interval, on a log axis
// ---------------------------------------------------------------------------

/** Time lost, %, for a checkpoint every `t` minutes: saves, plus half an interval and a restart per failure. */
export function timeLost(t: number, saveMin = 0.1, restartMin = 5, mtbfMin = 3024): number {
  return 100 * (saveMin / t + (t / 2 + restartMin) / mtbfMin);
}
const INTERVALS = Array.from({ length: 61 }, (_, i) => Number((10 ** ((i / 60) * Math.log10(1440))).toPrecision(4)));

export function CheckpointDemo() {
  const best = useMemo(() => INTERVALS.reduce((a, t) => (timeLost(t) < timeLost(a) ? t : a), INTERVALS[0]), []);
  const [k, setK] = useState(() => INTERVALS.indexOf(best));
  const t = INTERVALS[k];
  return (
    <div className="grid gap-3">
      <LineChart
        as="h4"
        title="Time lost by checkpoint interval"
        x={{ kind: 'log', values: INTERVALS, format: formatMinutes, label: 'Checkpoint interval', ticks: [1, 10, 60, 360, 1440] }}
        series={[{ id: 'lost', label: 'Time lost', values: INTERVALS.map((v) => timeLost(v)) }]}
        yDomain={[0, 3]}
        curve="smooth"
        markers={[{ x: best, label: `Our pick · ${formatMinutes(best)}` }]}
        playhead={t}
        onPlayhead={(v) => setK(INTERVALS.indexOf(v))}
        formatValue={pct}
        formatAxis={(v) => `${v}%`}
      />
      <Scrubber label="Try another interval" value={k} onChange={setK} min={0} max={INTERVALS.length - 1} format={(i) => `${formatMinutes(INTERVALS[i])} · ${pct(timeLost(INTERVALS[i]))} lost`} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// A run's benchmark rows: sparklines with a spread and the last value
// ---------------------------------------------------------------------------

const CKPT = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const MMLU = [14.2, 18.5, 21.0, 23.8, 25.6, 27.1, 28.9, 30.2, 31.4];
const TB = [null, null, 2.2, null, null, 5.6, null, null, 9.0];

export function SparklineRowsDemo() {
  const ck = (v: number) => `checkpoint ${v}`;
  const one = (v: number) => v.toFixed(1);
  return (
    <div className="grid max-w-xl rounded-lg border border-edge bg-panel px-4 py-2">
      <div className="border-b border-edge py-2">
        <Sparkline
          title="MMLU-Pro, every checkpoint"
          lead={<span className="text-small text-ink">MMLU-Pro <span className="text-ink-muted">· every checkpoint</span></span>}
          x={CKPT} xKind="linear" xFormat={ck} values={MMLU} band={band(MMLU, 0.8)}
          points last slot={1} layout="row" formatValue={one}
        />
      </div>
      <div className="py-2">
        <Sparkline
          title="Terminal-Bench 2.1, chosen checkpoints"
          lead={<span className="text-small text-ink">Terminal-Bench 2.1 <span className="text-ink-muted">· chosen</span></span>}
          x={CKPT} xKind="linear" xFormat={ck} values={TB} band={band(TB, 3.4)}
          points connect last slot={2} layout="row" formatValue={one}
        />
      </div>
    </div>
  );
}

const panel = 'rounded-lg border border-edge bg-panel p-4';

/** The entries for `gallery.tsx`'s `ENTRIES`. */
export const CHART_STORY_ENTRIES: Entry[] = [
  {
    name: 'LineChart / Scrubber',
    when: 'A figure that tells a story: steps, tokens or a log span on x; a step or stacked area; events, limits and spreads; a playhead a Scrubber drives.',
    specimens: [
      { label: 'capacity: stacked steps in state tones, events, labelled target and minimum, a playhead and its Scrubber', node: <div className={`${panel} max-w-4xl`}><CapacityDemo /></div> },
      { label: 'eval curves: 95 % bands, chosen checkpoints as rings, a numeric x with its name', node: <div className={`${panel} max-w-3xl`}><EvalCurvesDemo /></div> },
      { label: 'a log x axis with exact ticks, a clipped value axis, the pick as an event', node: <div className={`${panel} max-w-xl`}><CheckpointDemo /></div> },
    ],
  },
  {
    name: 'Sparkline rows',
    when: 'A run\'s benchmarks: the name, the trend with its spread, and the last value with ± in one row.',
    specimens: [
      { label: 'row layout, points, a whisker at the last value, sparse checkpoints connected', node: <SparklineRowsDemo /> },
    ],
  },
];
