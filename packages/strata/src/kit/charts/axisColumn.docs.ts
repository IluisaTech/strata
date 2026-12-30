import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'ChartAxisGroup',
  components: ['ChartAxisGroup'],
  summary: 'Charts stacked over one time axis share one value-axis column: every `LineChart`, `TimeSeriesChart` or vertical `BarChart` inside reports its widest label and draws with the widest of the group, so the plots and ticks line up and the widest label sits on the content edge.',
  variants: [
    { name: 'ChartAxisGroup', use: 'A run page\'s CPU / memory / GPU charts, one under the other.' },
  ],
  states: ['one chart (its own widest label)', 'several charts (the widest label of all of them)'],
  do: [
    'Wrap every chart that shares a time axis in one group.',
    'Let the kit size the column; the widest label is always on the content edge.',
  ],
  dont: [
    'Reserve a fixed `yAxisWidth` wider than the labels; it indents them from the content edge.',
    'Group charts that sit side by side with different axes.',
  ],
  a11y: ['Renders no element of its own; the charts keep their own figure, summary and table.'],
};
