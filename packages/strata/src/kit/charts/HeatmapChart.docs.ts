import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'HeatmapChart',
  components: ['HeatmapChart'],
  summary: 'How a distribution moves over time (a latency histogram\'s buckets per instant), the way a dashboard heatmap panel draws it. One hue, with more opacity for more, so the scale reads the same in both themes.',
  variants: [
    { name: 'HeatmapRow', use: 'One bucket ("≤ 0.25 s") and its value per instant; rows are drawn bottom-up in the order given.' },
    { name: 'x', use: 'Bucket instants in ms since the epoch, ascending.' },
    { name: 'hideTitle / toggleHost', use: 'A dashboard panel shows the title and hosts the app’s `actions` menu, if any.' },
  ],
  states: ['loading', 'failed', 'empty (no positive value)', 'drawn', 'cell under the cursor (outlined, read out under the plot)', 'read as a table (screen readers; nothing visible)'],
  do: [
    'Order rows from the smallest bucket to the largest, so the busiest band reads bottom to top.',
    'Pass `formatValue` with the unit of the cell value (requests, not seconds).',
    'Keep bucket labels short; they are cut at ten characters on the axis.',
  ],
  dont: [
    'Add a second hue or a diverging scale; intensity is opacity of `--chart-1`.',
    'Use it for one series over time; that is a `TimeSeriesChart`.',
  ],
  a11y: [
    'A `<figure>` labelled by its title and described by a sentence naming the bucket count, the instant count and the busiest cell.',
    'The plot is one Tab stop (`role="img"`, named "<title>. Use the arrow keys to read a cell."): the arrows move cell by cell without wrapping and Escape clears.',
    'The cell under the cursor is written as text ("bucket · instant · value") in a polite live region under the plot; it sits inside the `role="img"` element, so some screen readers may not announce it, and the table is the dependable path.',
    'Every cell is also in a real table in the figure, for screen readers only (visually hidden).',
  ],
};
