import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Section',
  components: ['Section'],
  summary: 'A titled part of a page: the heading, its count, status and actions, and its content. The level comes from where it sits; `weight` is how loud it is.',
  variants: [
    { name: 'weight="page-section"', use: 'A part of a page (the default).' },
    { name: 'weight="group"', use: 'A group inside a section or a box.' },
    { name: 'weight="legend"', use: 'A quiet label over a small group of facts. A group of fields is a `FormSection`.' },
    { name: 'count', use: 'How many things the section holds, after the title.' },
    { name: 'labelled', use: 'Names the `<section>` by its heading, so it is a `region` landmark (a profile\'s parts a person jumps between).' },
    { name: 'actions', use: 'The section\'s own actions, at the heading\'s right.' },
    { name: 'flush', use: 'The heading and its actions on one row, centred on each other, with no space under it: a header flush on what follows ("Files changed" over a diff).' },
    { name: 'errorSize="small"', use: 'The failure at the small `InlineError` size, for a settings page where several groups can fail at once.' },
    { name: 'state', use: 'Loading keeps the real title and draws the description as a bar; empty, error and denied replace the content.' },
  ],
  states: ['ready', 'loading (title, description bar)', 'refreshing (header line)', 'empty', 'error', 'denied', 'nested (one level deeper)'],
  do: [
    'Let the level come from the context; pass `as` only to fix an outline.',
    'Keep the heading in sentence case and the actions few.',
    'Pass `wide` when the content is a table.',
  ],
  dont: [
    'Set a heading by hand (`<h2 className="text-sm font-semibold">`); `count` in `@iluisa/strata/rails` counts it.',
    'Put a Section inside a bordered box to make a card; that is `Surface title=…`.',
  ],
  a11y: [
    'A `section` element with a real heading (`h2` on a page, one deeper inside another Section or a `HeadingLevel value="section"` frame).',
    'Owning its state, it sets `aria-busy` and renders one visually hidden status.',
  ],
};
