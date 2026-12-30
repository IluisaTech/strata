import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'GaugeChart',
  components: ['GaugeChart'],
  summary: 'One number against its range, as a dashboard gauge panel shows it: a sunken track, threshold steps as a thin outer band in their tones, the value as an arc, and the number written in the middle. It sits in `ChartFrame`, so it has a name, a sentence and a table.',
  variants: [
    { name: 'min / max', use: 'The range; 0 to 100 by default.' },
    { name: 'steps (GaugeStep[])', use: 'Thresholds in tones; the arc takes the tone of the step the value reaches, the accent when there are none. A `null` step value is the base.' },
    { name: 'label', use: 'A short line under the number saying what it is of; cut at 30 characters.' },
    { name: 'hideTitle / toggleHost', use: 'A dashboard panel shows the title and hosts the app’s `actions` menu, if any.' },
  ],
  states: ['loading', 'failed', 'empty (value null)', 'value in the base step', 'value in a threshold step', 'read as a table (screen readers; nothing visible)'],
  do: [
    'Choose step tones for what the reader should do, as a status does.',
    'Pass `formatValue` with the unit, so the number, the range ends and the sentence agree.',
    'Use it in a dashboard panel for one current value; use `TimeSeriesChart` for its history.',
  ],
  dont: [
    'Use a gauge to compare values; that is a `BarChart`.',
    'Rely on the arc colour alone; the number is always written in the middle.',
  ],
  a11y: [
    'A `<figure>` labelled by its title and described by "<title>: <value>, on a scale from <min> to <max>."',
    'The drawing is `aria-hidden`; there is no keyboard cursor, because there is one value.',
    'The value is also a real table in the figure, for screen readers only (visually hidden; no visible toggle).',
  ],
};
