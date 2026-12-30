import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SectionCard / ChartCard',
  components: ['SectionCard', 'ChartCard'],
  summary: '`SectionCard` is a section of a long reference page: a glyph, a title, one muted line, and its content in one bordered 4px card. `ChartCard` is one small chart in a bordered card, with an expand that opens the same chart larger in a `Modal`.',
  variants: [
    { name: 'SectionCard bare', use: 'A loading, failed or empty section: the content sits on the canvas with no frame.' },
    { name: 'SectionCard action', use: 'A control that belongs to the whole section, at the heading\'s right.' },
    { name: 'SectionCard id', use: 'The anchor an on-this-page nav jumps to; the heading is `${id}-title`.' },
    { name: 'ChartCard children(view)', use: 'Called with `expanded: false` for the card and `true` for the dialog, so the larger view can add full axes or height; pass `view.toggleHost` to the chart\'s `toggleHost`.' },
  ],
  states: ['SectionCard framed', 'SectionCard bare', 'ChartCard collapsed', 'ChartCard expanded (in a Modal, size xl)'],
  do: [
    'Hold `StatTile`s, `ChartCard`s and flat tables in a `SectionCard`.',
    'Use `bare` for a section whose read failed or found nothing.',
    'Keep the description to one line about what the numbers mean.',
    'Pass the card\'s `toggleHost` to the chart so the chart\'s menu (its `actions`) sits beside Expand.',
  ],
  dont: [
    'Put a `SectionCard` inside another `SectionCard`; no box has more than one bordered ancestor.',
    'Fence an empty state inside the frame.',
    'Give the chart inside a `ChartCard` its own visible title; the card names it.',
  ],
  a11y: [
    '`SectionCard` is a `<section>` labelled by its `h2` (`aria-labelledby`); the glyph is `aria-hidden`.',
    '`ChartCard`\'s title is an `h3`; Expand is an icon button named "Expand <title>".',
    'The expanded chart opens in a `Modal`, which moves focus in, traps Tab, closes on Escape and returns focus to Expand.',
    'The chart inside keeps its title as the figure\'s accessible name even when it is hidden visually.',
  ],
};
