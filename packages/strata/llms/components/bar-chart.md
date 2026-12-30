# BarChart

> Totals per day or per category, stacked or grouped, upright or across.

Import: `import { BarChart } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- A total per period split by kind: spend by day by service.
- layout="grouped" to compare kinds side by side; orientation="horizontal" for ranked categories with long names.

## Use something else when
- For a continuous measure over time. → `LineChart` ([card](line-chart.md))
- For one value against a limit. → `Meter` ([card](meter.md))
- For a set counted by state. → `StatusBar` ([card](status-bar.md))

## Variants

### BarChart
- `ChartSeries.reference`: A limit or a request, drawn neutral and dashed in `--chart-reference`.
- `BarChart layout="stacked" | "grouped"`: Parts of one quantity stack; measures in different units sit side by side.
- `BarChart orientation="horizontal"`: A ranked list: a category per row, the value at the end of each bar, no axis.
- `BarChart onActivate + activateHint`: Each bar is an action (a histogram bucket that filters the table under it).
- `BarChart patterns`: Textures every part always; by default they appear only under more contrast or forced colours.
- `hideTitle / toggleHost`: A dashboard panel or a titled `Surface` shows the title and hosts the app’s `actions` menu, if any, in its own header.

### TimeSeriesChart
- `TimeSeriesChart area`: A wash under a single line.
- `TimeSeriesChart curve="smooth"`: A monotone curve that never overshoots a value the data does not have.
- `TimeSeriesChart axes="minimal"`: A small chart in a `Surface`: no value axis, values in the legend, tooltip and table.
- `TimeSeriesChart ticks="binary" / zero={false}`: Steps of 1024 for bytes; fit the axis to the data (a percentage near 100).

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
- Use a horizontal `BarChart` for a share of a whole, with the share in the label.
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
| BarChart | `title` (required) | `string` |  | The chart's name, shown as its heading and used in its generated summary and table. |
| BarChart | `x` (required) | `ChartX` |  | The buckets: instants (`kind: 'time'`, ms since the epoch) or categories. |
| BarChart | `series` (required) | `ChartSeries[]` |  | One entry per measure, each with a value per bucket in `x` order; `null` is a gap. A `reference` series is drawn as a dashed comparison line. |
| BarChart | `description` | `ReactNode` |  | One line under the title. The generated summary follows it. |
| BarChart | `hideTitle` | `boolean` |  | Keep the title for assistive technology only, where the surface already shows it (a dashboard panel). |
| BarChart | `as` | `'h2' \| 'h3' \| 'h4'` |  | The heading level of the title, when it is shown. |
| BarChart | `layout` | `'stacked' \| 'grouped'` | `'stacked'` | Parts of a whole stack; separate measures sit side by side. |
| BarChart | `orientation` | `'vertical' \| 'horizontal'` | `'vertical'` | `vertical` (default) draws columns over the buckets; `horizontal` draws a ranked list of rows, one per bucket, as tall as its rows. |
| BarChart | `formatValue` | `ValueFormat` | `formatNumber` | Formats a value in the tooltip, the bar labels and the table. Default: the full number. |
| BarChart | `formatAxis` | `ValueFormat` | `formatCompact` | Formats the value-axis labels. Default: compact ("1.2K"). |
| BarChart | `height` | `'sm' \| 'md' \| 'fill' \| 'lg'` | `'md'` | Vertical bars only; a ranked list is as tall as its rows. |
| BarChart | `showFacts` | `boolean` |  | The generated facts under the title. Off where the caller's description already states them. |
| BarChart | `onActivate` | `((index: number) => void)` |  | Makes each bar an action (Enter, Space or a click): a histogram bucket that filters the table under it. `activateHint` says what pressing does. |
| BarChart | `activateHint` | `string` |  | With `onActivate`, a sentence added to the keyboard hint for assistive technology: what pressing a bar does. |
| BarChart | `patterns` | `boolean` |  | Texture every part of a multi-series chart, always. By default the textures appear only under `prefers-contrast: more` or forced colours; solid fills parted by a surface gap are the default look. |
| BarChart | `className` | `string` |  |  |
| BarChart | `toggleHost` | `HTMLElement \| null` |  | Draw the app's `actions` menu in the host's header instead (a dashboard panel). |
| BarChart | `loading` | `boolean` |  | Rows the shape of a chart while the data is coming. |
| BarChart | `error` | `unknown` |  | The thrown value — never a string made from it. |
| BarChart | `onRetry` | `(() => void)` |  | Called by the Retry button shown with `error`. |
| BarChart | `emptyMessage` | `string` |  | What to say when there is nothing to draw. |
| BarChart | `ariaDescription` | `string` |  | What the chart is for, read before the sentence generated from its data: "Requests per minute against the 500 limit". Assistive technology only. |
| BarChart | `actions` | `MenuEntry[]` |  | The app's own actions for this chart ("Download CSV", "Open in Explore"): a ⋯ menu, only when given. |

## Example

The code the site runs on its BarChart page (`#/bar-chart`), which has 2 more.

```tsx
import { BarChart, type ChartSeries } from '@iluisa/strata/kit';

const days = Array.from({ length: 14 }, (_, i) => Date.UTC(2026, 9, 1 + i));
const series: ChartSeries[] = [
  { id: 'compute', label: 'Compute', values: days.map((_, i) => 40 + ((i * 7) % 20)) },
  { id: 'storage', label: 'Storage', values: days.map((_, i) => 12 + ((i * 3) % 6)) },
  { id: 'egress', label: 'Egress', values: days.map((_, i) => 5 + ((i * 5) % 4)) },
];

export default function StackedByDay() {
  return (
    <BarChart
      as="h4"
      title="Usage by day"
      x={{ kind: 'time', values: days, timeZone: 'UTC', granularity: 'day' }}
      series={series}
      formatValue={(v) => `$${v}`}
    />
  );
}
```
