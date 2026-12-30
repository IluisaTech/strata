import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Card / ClickableCard / AddCard',
  components: ['Card', 'ClickableCard', 'AddCard'],
  summary: '`Card` groups things that belong together on the page\'s own paper: no box and no rules, whitespace parts it from the next thing. `ClickableCard` is a card or row whose whole surface is the target; `AddCard` is the dashed slot that is itself the "add one" affordance.',
  variants: [
    { name: 'Card padded', use: 'A little vertical padding when the group sits tight against its neighbours.' },
    { name: 'ClickableCard density="card"', use: 'A bordered surface in a chooser of two to six things.' },
    { name: 'ClickableCard density="row"', use: 'The same target inside a dense list: no edge, hover fill only, tighter padding.' },
    { name: 'ClickableCard role="radio"', use: 'A card in a radio group; pass `role` and `aria-checked` and the default `aria-pressed` is dropped.' },
    { name: 'AddCard', use: 'The empty slot a new dashboard or panel will occupy.' },
  ],
  states: ['default', 'hover (neutral fill)', 'focus-visible (accent ring)', 'selected (accent edge and selection tint; the border never changes width)', 'disabled (faint ink)'],
  do: [
    'Let whitespace separate a card from the next section.',
    'Use `ClickableCard` when the whole surface is one target and sizes to its content.',
    'Give `AddCard` a verb label: "Add panel", "New dashboard".',
  ],
  dont: [
    'Nest a card inside another card; journey 27 fails more than one bordered ancestor.',
    'Draw a card as a white rounded box or rule it above and below.',
    'Put buttons or links inside a `ClickableCard`; it is a native button and the whole surface is the target.',
  ],
  a11y: [
    '`ClickableCard` and `AddCard` are native `<button type="button">`, so Enter and Space work and they are in the tab order, with an accent focus ring.',
    '`ClickableCard` sets `aria-pressed` from `selected` unless the caller declares its own `role`.',
    '`AddCard`\'s plus glyph is `aria-hidden`; the `label` is the name.',
    '`Card` is a plain div with no role; the heading above it names the group.',
  ],
};
