import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Mark',
  components: ['Mark'],
  summary: 'The Iluisa brand mark: a lit ball. It picks its own drawing for the size and the theme.',
  variants: [
    { name: 'className', use: 'Size it (`h-6 w-6`). 24 px and under draws the small drawing.' },
    { name: 'size', use: 'The width in pixels, when it is known before render.' },
    { name: 'tone="dark"', use: 'On a ground that is dark in both themes.' },
    { name: 'busy', use: 'Only while something is really running: a build, an answer being written.' },
  ],
  states: ['at rest, light on', 'busy (still for readers who ask for less motion)'],
  do: [
    'Put the word "Iluisa" or a label beside it as real text.',
    'Use `busy` from real state, and drop it when the work ends.',
  ],
  dont: [
    'Recolour or stretch it, or show it without its light.',
    'Use it for a project or for somebody else; projects have their own pebbles.',
  ],
  a11y: ['The SVG is `aria-hidden="true"` and `focusable="false"`, because the name or a label is always beside it as text.'],
};
