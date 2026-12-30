import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Progress',
  components: ['Progress'],
  summary: 'How far along a piece of work is: determinate with a `value`, indeterminate without one; a bar or a spinner.',
  variants: [
    { name: 'value', use: 'Percent done (0–100); absent, the bar is indeterminate.' },
    { name: 'shape="bar"', use: 'A region or a row: a build, a migration, an import.' },
    { name: 'shape="spinner"', use: 'A control\'s own place, where a bar does not fit.' },
    { name: 'eta', use: 'Time left as words ("about 2 min left").' },
  ],
  states: ['determinate', 'indeterminate', 'with label and eta', 'reduced motion (no animation)'],
  do: [
    'Name the work with `label`; it is the progressbar\'s name.',
    'Show a value when the work can say how far it is.',
    'Let a loading region draw its placeholder; the clock adds Progress after three seconds.',
  ],
  dont: [
    'Draw a spinner where data is loading; pass the component `state="loading"`.',
    'Use it for an amount of a limit; that is a `Meter`.',
  ],
  a11y: [
    '`role="progressbar"` with `aria-valuenow`/`aria-valuetext` when determinate, and only a name when not.',
    'Under `prefers-reduced-motion` the bar and spinner do not move.',
  ],
};
