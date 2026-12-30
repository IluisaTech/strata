import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'NavItem',
  components: ['NavItem'],
  summary: 'A row in a vertical navigation: a link to the section, where active means current page. A plain click calls `onClick` so the tab router navigates; a modified click is left to the browser.',
  variants: [
    { name: 'current="page"', use: 'An app\'s section nav, the default.' },
    { name: 'current="location"', use: 'An on-this-page nav whose rows are anchors in one page.' },
    { name: 'icon', use: 'A leading glyph, muted at rest and in the accent when active.' },
    { name: 'style', use: 'Only the indent of a row in a tree (`depth * n`).' },
  ],
  states: ['default (muted ink)', 'hover (neutral fill)', 'active (accent tint, accent ink, medium weight)', 'focus-visible (accent ring)'],
  do: [
    'Give every row a real `href`, so it opens in a new tab and its link can be copied.',
    'Mark exactly one row active, the one for the current page.',
    'Keep labels short and in sentence case: "Access keys", "Billing".',
  ],
  dont: [
    'Draw the active fill without `active`; the state must reach `aria-current`.',
    'Use a `Select` or `SegmentedControl` as a section nav.',
    'Build a nav row from a raw `<button>`; `count` in `@iluisa/strata/rails` counts raw buttons and names `NavItem` instead.',
  ],
  a11y: [
    'An `<a href>`, so it is announced as a link and works with modified clicks.',
    'The active row carries `aria-current` (`page` or `location`); inactive rows carry none.',
    'The glyph is `aria-hidden`; the text is the name, truncated visually but complete in the DOM.',
  ],
};
