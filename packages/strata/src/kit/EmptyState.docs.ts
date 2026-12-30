import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'EmptyState / Skeleton / Pager',
  components: ['EmptyState', 'Skeleton', 'Pager'],
  summary: 'The three states a list has that are not "here are the rows". `EmptyState` says there is nothing here yet in a short left-aligned message (what, then why if it helps) with at most one action; `Skeleton` draws rows the shape of the rows that are coming; `Pager` is page n of m with the two steps.',
  variants: [
    { name: 'EmptyState hint', use: 'One more line: what will appear here, or how to make the first one.' },
    { name: 'EmptyState action', use: 'The one action, supplied by the caller (usually the create button).' },
    { name: 'EmptyState compact', use: 'One line for a section of a longer page that simply has nothing yet.' },
    { name: 'Skeleton rows', use: 'How many placeholder rows to draw; five by default.' },
    { name: 'Pager', use: 'Renders nothing when there is one page or none.' },
  ],
  states: ['EmptyState default', 'EmptyState compact', 'Skeleton loading', 'Pager first page (Prev disabled)', 'Pager last page (Next disabled)', 'Pager hidden (one page)'],
  do: [
    'Show `EmptyState` only after a read that succeeded; use `AsyncRegion` or `DataTable` to guarantee it.',
    'Say what will appear here: "No access keys yet."',
    'Use `Skeleton` in place of a spinner while rows load.',
  ],
  dont: [
    'Centre a glyph over two grey lines.',
    'Render an `EmptyState` in the same pass as an `ErrorState`.',
    'Offer more than one action in an empty state, or offer the heading\'s primary again beside it.',
    'Fence it in a border, a dashed box or a card, or push its action to the far right; the action sits at the left with the sentence.',
  ],
  a11y: [
    '`EmptyState` is plain text in reading order with no live region; its action is whatever button the caller passes.',
    '`Skeleton` sets `aria-busy="true"` and `aria-live="polite"` and contains visually hidden "Loading…" text.',
    '`Pager` uses two kit ghost buttons, "← Prev" and "Next →", disabled at the ends, with "n / m" between them; it has no landmark or `aria-current` of its own.',
  ],
};
