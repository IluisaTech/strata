import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'TimeSeriesChart / BarChart / Sparkline',
  components: ['TimeSeriesChart', 'BarChart', 'Sparkline'],
  summary: 'Numbers over time or across categories, drawn as a figure with a name, a description generated from the data, a keyboard and a table. `TimeSeriesChart` is a number over time, `BarChart` is quantities or ranked categories (what a pie becomes), and `Sparkline` is a stat\'s recent trend beside the number.',
  variants: [
    { name: 'TimeSeriesChart area', use: 'A wash under a single line.' },
    { name: 'TimeSeriesChart curve="smooth"', use: 'A monotone curve that never overshoots a value the data does not have.' },
    { name: 'TimeSeriesChart axes="minimal"', use: 'A small chart in a `Surface`: no value axis, values in the legend, tooltip and table.' },
    { name: 'TimeSeriesChart ticks="binary" / zero={false}', use: 'Steps of 1024 for bytes; fit the axis to the data (a percentage near 100).' },
    { name: 'ChartSeries.reference', use: 'A limit or a request, drawn neutral and dashed in `--chart-reference`.' },
    { name: 'BarChart layout="stacked" | "grouped"', use: 'Parts of one quantity stack; measures in different units sit side by side.' },
    { name: 'BarChart orientation="horizontal"', use: 'A ranked list: a category per row, the value at the end of each bar, no axis.' },
    { name: 'BarChart onActivate + activateHint', use: 'Each bar is an action (a histogram bucket that filters the table under it).' },
    { name: 'BarChart patterns', use: 'Textures every part always; by default they appear only under more contrast or forced colours.' },
    { name: 'hideTitle / toggleHost', use: 'A dashboard panel or a titled `Surface` shows the title and hosts the app’s `actions` menu, if any, in its own header.' },
  ],
  states: ['loading (placeholder rows)', 'failed (ErrorState with Retry)', 'empty ("No data in this range.")', 'drawn', 'cursor on a bucket (tooltip and announcement)', 'series hidden from the legend (at least one stays)', 'read as a table (screen readers; nothing visible)'],
  do: [
    'Pass `formatValue` with the unit, and put the unit in the title or on the axis, never both.',
    'Pass the thrown value to `error` and a retry to `onRetry`; the chart says it failed the way a list does.',
    'Use a horizontal `BarChart` for a share of a whole, with the share in the label.',
    'Pass the zone with `timeZone` when the chart is about a place, not the viewer.',
  ],
  dont: [
    'Draw a chart in the screen that needed it.',
    'Hand-write the description; the chart generates it from the data.',
    'Add a ninth hue for a ninth series, or colour a series by hand; `count` in `@iluisa/strata/rails` counts colour literals.',
    'Start a bar anywhere but zero, or part stacked bars with a stroke; the surface gap parts them.',
  ],
  a11y: [
    'Each chart is a `<figure>` labelled by its title and described by a sentence generated from its data; `hideTitle` keeps the title for assistive technology only.',
    'The plot is one Tab stop (`role="img"`, named "<title>, chart"): Left and Right move bucket by bucket (Up and Down in a ranked list), Home and End jump, Escape clears; the focused values are read through one polite live region.',
    'The same numbers are a real table inside the figure for screen readers only (visually hidden, no focus stop, no visible toggle); the keyboard cursor on the plot steps through every bucket and says each one.',
    'Series are told apart by colour and by dash, marker or pattern; legend entries are toggle buttons with `aria-pressed`, and hiding the last data series is refused and announced.',
    'With `onActivate`, Enter and Space on the focused bar activate it.',
  ],
};
