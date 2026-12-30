import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'TimelineLanes',
  components: ['TimelineLanes', 'AttemptWaterfall'],
  summary: 'A few lanes of bars over time with a now line and a reserved-start line: what runs, what is reserved, what backfills, a run\'s or a CI run\'s jobs. A `LineChart` sibling for spans, not a Gantt editor. `AttemptWaterfall` is its preset for a request\'s provider attempts on an elapsed axis.',
  variants: [
    { name: 'x="time" | "elapsed"', use: 'A clock (epoch ms), or time since a start (ms), written "1.2 s".' },
    { name: 'TimelineBar planned', use: 'Not started: a dashed outline, no fill (a reserved start, a refused request).' },
    { name: 'TimelineBar live', use: 'Still going: the open end is dashed.' },
    { name: 'TimelineBar tone', use: 'A tone that beats the state\'s, such as a CI job in progress (violet).' },
    { name: 'TimelineLine kind', use: '`now` dashed and faint, `reserved` a solid ink line, `mark` dotted.' },
    { name: 'onSelect + selectedId', use: 'Every bar is a button; the chosen one is outlined (a job opens its steps).' },
  ],
  states: ['Running, reserved, backfill and refused lanes', 'Now and reserved lines', 'A short bar with its label after it', 'Selectable bars', 'Attempts: failed, then answered', 'An attempt in flight'],
  do: [
    'Give each bar a state word; its tone follows the unit-grid colour rule.',
    'Keep it to a few lanes; a long list of runs is a `DataTable`.',
    'Name the figure with the place and span: "us-central1 · 8 × H100 · next 6 hours".',
  ],
  dont: [
    'Colour a bar from the chart palette.',
    'Make bars draggable; times are set elsewhere.',
    'Use it for a value over time; that is `LineChart`.',
  ],
  a11y: [
    'The lanes are a list named by `title`; each lane is a list of its bars, and each bar is said in words: "eval-mmlu, running, 13:10 to 13:50".',
    'With `onSelect`, bars are buttons with `aria-pressed`, reachable by Tab.',
    'The lines are listed in a screen-reader description ("Reserved start: 14:20").',
    'Planned bars differ by a dashed outline and live bars by a dashed end, not by colour alone.',
  ],
};
