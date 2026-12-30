# Sparkline

> A small trend, inline beside a number or a row label.

Import: `import { Sparkline } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- The shape of a measure where a full chart would crowd: a tile, a table row, a benchmark list.
- layout="row" with a lead for a list of measures; last shows the latest value.
- LineChart variant="spark" draws the same thing when the trend sits inside a chart layout.

## Use something else when
- When the axes and values must be read. → `LineChart` ([card](line-chart.md))
- For one current figure. → `StatTile` ([card](stat-tile.md))

## Variants
- `ChartSeries.reference`: A limit or a request, drawn neutral and dashed in `--chart-reference`.
- `hideTitle / toggleHost`: A dashboard panel or a titled `Surface` shows the title and hosts the app’s `actions` menu, if any, in its own header.

## States
- loading (placeholder rows)
- failed (ErrorState with Retry)
- empty ("No data in this range.")
- drawn
- cursor on a bucket (tooltip and announcement)
- series hidden from the legend (at least one stays)
- read as a table (screen readers; nothing visible)

## Do
- Pass `formatValue` with the unit, and put the unit in the title or on the axis, never both.
- Pass the thrown value to `error` and a retry to `onRetry`; the chart says it failed the way a list does.
- Pass the zone with `timeZone` when the chart is about a place, not the viewer.

## Don't
- Draw a chart in the screen that needed it.
- Hand-write the description; the chart generates it from the data.
- Add a ninth hue for a ninth series, or colour a series by hand; `count` in `@iluisa/strata/rails` counts colour literals.
- Start a bar anywhere but zero, or part stacked bars with a stroke; the surface gap parts them.

## Accessibility
- Each chart is a `<figure>` labelled by its title and described by a sentence generated from its data; `hideTitle` keeps the title for assistive technology only.
- The plot is one Tab stop (`role="img"`, named "<title>, chart"): Left and Right move bucket by bucket (Up and Down in a ranked list), Home and End jump, Escape clears; the focused values are read through one polite live region.
- The same numbers are a real table inside the figure for screen readers only (visually hidden, no focus stop, no visible toggle); the keyboard cursor on the plot steps through every bucket and says each one.
- Series are told apart by colour and by dash, marker or pattern; legend entries are toggle buttons with `aria-pressed`, and hiding the last data series is refused and announced.
- With `onActivate`, Enter and Space on the focused bar activate it.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Sparkline | `title` (required) | `string` |  | What the trend is of. Kept for assistive technology, the generated summary and the table. |
| Sparkline | `x` (required) | `number[]` |  | The x value of each point: instants in ms since the epoch, or numbers with `xKind="linear"`. |
| Sparkline | `values` (required) | `(number \| null)[]` |  | One value per entry in `x`; `null` is a gap unless `connect` is set. |
| Sparkline | `toggleHost` | `HTMLElement \| null` |  | Draw the actions menu in this element instead (a dashboard panel's header). |
| Sparkline | `actions` | `MenuEntry[]` |  | The app's own actions: a ⋯ menu, only when given. |
| Sparkline | `lead` | `ReactNode` |  | The number this is the trend of; heads the frame, beside the actions menu. |
| Sparkline | `formatValue` | `ValueFormat` |  | Formats a value in the tooltip, the table and the `last` value. Default: the full number. |
| Sparkline | `className` | `string` |  |  |
| Sparkline | `timeZone` | `string` |  | The zone times are written in. Omitted, the viewer's own. |
| Sparkline | `band` | `SeriesBand` |  | A spread around each value (a 95 % interval). |
| Sparkline | `last` | `boolean` |  | Write the last value (with its spread) after the drawing. |
| Sparkline | `points` | `boolean` |  | A dot at every value. |
| Sparkline | `connect` | `boolean` |  | Draw across `null`s. |
| Sparkline | `slot` | `number` |  | A chart palette slot, 1–8, when sparklines in one list compare runs. Defaults to the accent. |
| Sparkline | `xKind` | `'time' \| 'linear'` |  | `linear`: `x` holds numbers (checkpoints, steps), written by `xFormat`. Defaults to time. |
| Sparkline | `xFormat` | `ValueFormat` |  | With `xKind="linear"`, how an x value is written in the tooltip and the table ("step 1.2K"). |
| Sparkline | `layout` | `'stack' \| 'row'` |  | `row`: lead, drawing, value and the actions menu on one line. |

## Example

The code the site runs on its Sparkline page (`#/sparkline`), which has 1 more.

```tsx
import { Sparkline } from '@iluisa/strata/kit';

const t0 = Date.UTC(2026, 8, 30, 12, 0);
const times = Array.from({ length: 48 }, (_, i) => t0 + i * 60_000);
const values = times.map((_, i) => Number((0.4 + 0.3 * Math.sin(i / 5)).toFixed(2)));

export default function BesideANumber() {
  return (
    <div className="page-content-read">
      <Sparkline title="Error rate, trend" x={times} values={values} formatValue={(v) => `${v}%`} />
    </div>
  );
}
```
