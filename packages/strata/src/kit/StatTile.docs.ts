import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'StatTile',
  components: ['StatTile'],
  summary: 'One number that matters, named by a label above it and explained by a line under it. The number is the heaviest thing in the tile.',
  variants: [
    { name: 'size="md"', use: 'The default tile, in a row of key figures.' },
    { name: 'size="sm"', use: 'A fact in a row of four under a title, with the value at the section step.' },
    { name: 'unit', use: 'A unit set small after the value ("per 1M", "tok/s").' },
    { name: 'tone', use: 'Only when the number is itself a state (uptime 99.9%); never decoration.' },
    { name: 'onClick', use: 'The tile opens what it counts; it becomes a button.' },
    { name: 'children', use: 'In place of `value`, for a fact that is not a number.' },
  ],
  states: ['default', 'no value (an em dash)', 'clickable (hover strengthens the edge)', 'muted (70% opacity, not clickable)', 'toned'],
  do: [
    'Label the tile with what it counts: "Open pull requests", "Monthly cost".',
    'Put the comparison or period in `subtext`: "vs. last week", "last 30 days".',
    'Pass `null` for a value that is not known yet, so the tile shows a dash.',
  ],
  dont: [
    'Colour a number for emphasis; `tone` is for a number that is a state.',
    'Put a ring inside the tile or wrap it in another card.',
    'Use a tile for a number nobody acts on; a `KeyValue` row is quieter.',
  ],
  a11y: [
    'With `onClick` (and not `muted`) the tile is a native `<button type="button">`; its accessible name is all the text inside it, label first.',
    'Without `onClick` it is a plain div; the label is visible text, not a heading.',
    'The `icon` is not hidden automatically; pass an `aria-hidden` glyph.',
  ],
};
