import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'KeyValues / DetailGrid',
  components: ['KeyValues', 'KeyValue', 'DetailGrid', 'DetailGridFull', 'DetailSection'],
  summary: '`KeyValues` / `KeyValue` are the facts about one object, each value beside its label in a capped definition grid. `DetailGrid` lays a wide detail page\'s sections out in two columns, one below 1440px; `DetailGridFull` is a section that spans both. `DetailSection` is one section of a detail page flat on the canvas: a section title and its content, no box: a detail page is not a stack of cards.',
  variants: [
    { name: 'grid (default)', use: 'The label column fits the longest label up to 9rem; on a phone the pairs stay side by side in a 7rem column.' },
    { name: 'KeyValues', use: 'A label column of up to 11rem and a value column, capped at the reading width so pairs stay pairs.' },
    { name: 'KeyValues variant="rows"', use: 'One fact per ruled row, the value right-aligned in tabular figures: a panel\'s side column, a run\'s facts.' },
    { name: 'DetailGrid', use: 'Sections in DOM order, left column then right, each as tall as its content.' },
    { name: 'DetailGridFull', use: 'A table, an editor or a destructive block that must not sit beside anything.' },
    { name: 'DetailSection', use: 'A heading and its content on the page, no border; stack them with `space-y-section` or lay them in a `DetailGrid`.' },
    { name: 'DetailSection ruled', use: 'One hairline above the heading, for a seam between long sections; never a rule under it.' },
  ],
  states: ['two columns (wide)', 'one column (below sm)'],
  do: [
    'Use `KeyValues` for the facts of one object, with `KeyValue` rows inside it.',
    'Resolve ids to names in values; an id that must show is `IdMeta`.',
    'Wrap a table in `DetailGridFull` inside a `DetailGrid`.',
    'Build a detail page from `DetailSection`s; keep `Panel` for an instrument (a figure with its controls, a live run).',
  ],
  dont: [
    'Right-align a value across the page from its label.',
    'Build a two-column `<table>` for one object\'s facts; `count` in `@iluisa/strata/rails` counts raw tables.',
    'Put anything but `KeyValue` rows directly inside `KeyValues`; it is a `<dl>`.',
    'Stretch a short section to match its neighbour.',
    'Stack bordered cards to make a detail page; a section is a heading on the canvas, not a box.',
  ],
  a11y: [
    '`KeyValues` is a `<dl>` and each `KeyValue` a `<dt>` and `<dd>`, so a screen reader announces the pairs as a description list.',
    '`DetailGrid` changes layout only; the reading order is the DOM order.',
    '`DetailSection` is a `<section>` whose `h2` is its title, so the page outline lists it.',
  ],
};
