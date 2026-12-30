# LineChart

> Values over time or over a number line: one or many series, steps, areas, stacks, references and markers.

Import: `import { LineChart } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- A measure over time (requests, latency, nodes held) or over a linear axis (an eval curve per checkpoint).
- curve="step" for counts that jump; area or stacked for parts of a whole; a reference series for a target or limit.
- Markers name the moments that explain a change (a deploy, a node lost).

## Use something else when
- For totals per day or per category. → `BarChart` ([card](bar-chart.md))
- For a small trend beside a number. → `Sparkline` ([card](sparkline.md))
- For one current value. → `StatTile` ([card](stat-tile.md))

## It replaces
- `TimeSeriesChart`: LineChart does everything it does; TimeSeriesChart is a thin wrapper kept for existing code.

## Variants

### LineChart
- `x kind`: `time` for clocks, `linear` for steps or tokens, `log` for checkpoints or sizes.
- `curve`: `step` for counts that change in jumps (nodes), `smooth` for sampled values, `linear` otherwise.
- `band`: A shaded lower–upper range on a series, read as "v ± n" in the table.
- `pendingFrom`: A series whose values from this index on are still running (an eval 41 of 89 tasks in): drawn dashed and fainter, never a chosen ring, and read as "(pending)" in the tooltip, the table and the summary.
- `markers`: Events on the x axis ("node lost", "checkpoint"), toned by state.

### Scrubber
- `playhead`: Controlled; pair with `Scrubber` to replay a run.

## States
- Capacity over time with markers and a target line
- Eval curves with bands on a log axis
- A run's last eval still running, dashed
- A playhead driven by the scrubber
- At 390 px end labels move into the legend

## Do
- Give a series a `tone` when it is a state (training, joining), not a palette hue.
- Label reference lines with their value ("target 20").
- Set `pendingFrom` on a run whose last value is partial, and say how far it is in a marker ("Running · 41 of 89 tasks").

## Don't
- Animate the playhead on its own; it moves only when the user plays or drags.
- Use a band without saying what range it is in the description.

## Accessibility
- Every chart has a generated summary and, for screen readers only, a real table (± cells and an Events column) in the figure; nothing visible.
- Arrow keys move a cursor read out in a polite live region; Enter sets the playhead.
- The scrubber is a slider with a worded value; with reduced motion, Play jumps to the end.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| LineChart | `title` (required) | `string` |  | The chart's name, shown as its heading and used in its generated summary and table. |
| LineChart | `x` (required) | `LineX` |  | The x axis: instants (`kind: 'time'`) or numbers on a `linear` or `log` scale, with an optional format and axis label. |
| LineChart | `series` (required) | `LineSeries[]` |  | One entry per line, each with a value per point in `x` order; `null` is a gap. A series can carry a band, points, marked indices or be a dashed `reference`. |
| LineChart | `description` | `ReactNode` |  | One line under the title. The generated summary follows it. |
| LineChart | `hideTitle` | `boolean` |  | Keep the title for assistive technology only, where the surface already shows it (a dashboard panel). |
| LineChart | `as` | `'h2' \| 'h3' \| 'h4'` |  | The heading level of the title, when it is shown. |
| LineChart | `domain` | `[number, number]` |  | The span the x axis covers, when it is wider than the data (0 h to 10 h). |
| LineChart | `yDomain` | `[number, number]` |  | A fixed value axis; marks outside it are clipped (a curve that runs off the top). |
| LineChart | `formatValue` | `ValueFormat` | `formatNumber` | Values in the tooltip, the table and the summary. |
| LineChart | `formatAxis` | `ValueFormat` | `formatCompact` | Values on the axis. Defaults to a compact form of the same number. |
| LineChart | `zero` | `boolean` | `true` | Start the value axis at zero (the default). |
| LineChart | `curve` | `'linear' \| 'smooth' \| 'step'` | `'linear'` | `step` holds a value until the next sample (capacity); `smooth` is a monotone cubic. |
| LineChart | `stacked` | `boolean` | `false` | Fill the data series as areas stacked in series order (the first at the bottom). |
| LineChart | `area` | `boolean` | `false` | A wash under a single line. |
| LineChart | `markers` | `ChartMarker[]` | `[]` | Events on the x axis. |
| LineChart | `playhead` | `number \| null` |  | Where the playhead is, in x units; `null` or omitted draws none. |
| LineChart | `onPlayhead` | `((x: number) => void)` |  | Makes the playhead movable from the plot: drag, or Enter on a bucket. |
| LineChart | `height` | `'sm' \| 'md' \| 'fill' \| 'lg'` | `'md'` | The plot's height: `sm`, `md` (default) or `lg` from the chart height tokens, or `fill` to take the container's height. |
| LineChart | `showFacts` | `boolean` |  | The generated facts under the title. On by default; off where the description already states them. |
| LineChart | `className` | `string` |  |  |
| LineChart | `toggleHost` | `HTMLElement \| null` |  | Draw the app's `actions` menu in this element instead (a dashboard panel's header). |
| LineChart | `legendValues` | `Record<string, LegendValue>` |  | One figure per series id, right-aligned in a list legend. |
| LineChart | `variant` | `'full' \| 'spark'` | `'full'` | Internal: the sparkline's bare drawing. |
| LineChart | `yAxisWidth` | `number` | `0` | The minimum width of the value-axis labels' column, in px, as on `TimeSeriesChart`. Charts stacked over one axis pass the same number so their plots start at the same x. |
| LineChart | `lead` | `ReactNode` |  | Internal: what heads a sparkline's frame. |
| LineChart | `trail` | `ReactNode` |  | Internal: a sparkline's value beside its drawing. |
| LineChart | `inline` | `boolean` | `false` | Internal: a sparkline drawn in one row with its lead and value. |
| LineChart | `loading` | `boolean` |  | Rows the shape of a chart while the data is coming. |
| LineChart | `error` | `unknown` |  | The thrown value — never a string made from it. |
| LineChart | `onRetry` | `(() => void)` |  | Called by the Retry button shown with `error`. |
| LineChart | `emptyMessage` | `string` |  | What to say when there is nothing to draw. |
| LineChart | `ariaDescription` | `string` |  | What the chart is for, read before the sentence generated from its data: "Requests per minute against the 500 limit". Assistive technology only. |
| LineChart | `actions` | `MenuEntry[]` |  | The app's own actions for this chart ("Download CSV", "Open in Explore"): a ⋯ menu, only when given. |

## Taste rules that name it
- T-42 Aim for the instrument look: Aim for dense but calm instrument panels: a run header with a status pill and elapsed time, fact rows, node grids, a step rail, cost tables, and curves with bands and markers. Keep the copy discipline (T-33) and the neutral accent (T-02).

## Example

The code the site runs on its LineChart page (`#/line-chart`), which has 3 more.

```tsx
import { LineChart, type LineSeries } from '@iluisa/strata/kit';

const t0 = Date.UTC(2026, 8, 30, 12, 0);
const times = Array.from({ length: 48 }, (_, i) => t0 + i * 60_000);
const wave = (base: number, amp: number, phase: number) =>
  times.map((_, i) => Math.round(base + amp * Math.sin(i / 5 + phase)));

const series: LineSeries[] = [{ id: 'rpm', label: 'Requests', values: wave(120, 30, 0) }];

export default function OverTime() {
  return (
    <LineChart
      as="h4"
      title="Requests per minute"
      x={{ kind: 'time', values: times, timeZone: 'UTC' }}
      series={series}
      area
    />
  );
}
```
