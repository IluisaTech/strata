import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'DotFacts',
  components: ['DotFacts'],
  summary: 'The kit\'s one separator: facts joined by " · " in a line that can wrap ("payments · Unnamed account · 1 hour ago"). A "·" never ends a line and never starts one, a fact never splits mid-way, and screen readers and copies get "a · b · c".',
  variants: [
    { name: 'items', use: 'Strings or nodes; empty ones are dropped with their separator. `{ fact, className, attrs }` puts classes (e.g. `sm:hidden`) or `data-*` hooks on one run.' },
    { name: 'wrap', use: 'A card\'s facts line: a fact longer than the whole line wraps inside itself instead of overflowing the card.' },
  ],
  states: ['one line (every "·" shown)', 'wrapped (the run that starts each line hides its "·")', 'a run hidden at this width (skipped; the next visible run keeps its "·")'],
  do: [
    'Use it for every user-visible facts line that can wrap at 390 px.',
    'Pass `wrap` when a single fact can be wider than its container.',
  ],
  dont: [
    'Hand-join facts with " · " in a line that can wrap; the "·" ends or starts a line.',
    'Glue the "·" to the previous fact; every wrapped line then ends on one.',
    'Use it for titles, tooltips or aria labels; plain " · " text is right there.',
  ],
  a11y: [
    'The visible "·" is a decorative pseudo-element; each run after the first carries an `sr-only` "· " so the text reads and copies as "a · b".',
    'Line starts are measured from client rects and only toggle `visibility`, so they never move a line break.',
  ],
};
