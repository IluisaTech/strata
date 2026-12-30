import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Slot',
  components: ['Slot', 'SlotOption', 'SlotSection', 'SlotProvider'],
  summary: 'A named element whose text, link, image, option, visibility or section order can be edited or A/B/N tested without a release. The children are the default; with no published value the markup is unchanged apart from its `data-iluisa-*` attributes.',
  variants: [
    { name: 'kind="text"', use: 'Plain text: a heading, a lede, a button label. The children are the default.' },
    { name: 'kind="rich"', use: 'Short formatted text; `default` is the children’s Markdown source.' },
    { name: 'kind="link"', use: 'A label and an `href` (https, http, mailto or relative).' },
    { name: 'kind="image"', use: 'An image’s `src` and required `alt`.' },
    { name: 'kind="choice"', use: 'One of two or more prerendered `SlotOption`s: a layout, a section design.' },
    { name: 'kind="visible"', use: 'A part that can be dropped.' },
    { name: 'kind="order"', use: '`SlotSection`s in a published order: plans, features.' },
  ],
  states: ['no published value (the code default)', 'published value from the bootstrap block', 'choice unchosen (every option rendered, the first shown)', 'choice chosen (one option)', 'visible false (nothing rendered)'],
  do: [
    'Choose a stable dotted ID (`hero.title`, `pricing.cta`); metrics and history follow it.',
    'Write the ID, kind, default, option and section names as literals, so the manifest plugin can read them.',
    'Render the element itself with `as`, so no wrapper is added.',
    'Use `useSlot` where a component draws the value itself (an animated heading), and keep a `Slot` on the element the gateway rewrites.',
  ],
  dont: [
    'Put markup in a text slot; use `rich`.',
    'Reuse an ID: the build fails on a duplicate.',
    'Hide options with a script; the stylesheet shows the first option when none is chosen.',
  ],
  a11y: [
    'A slot adds no role or name: the element keeps its own semantics.',
    'An image slot refuses a value without `alt` and keeps the default.',
  ],
};
