import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SectionDisclosure',
  components: ['SectionDisclosure', 'DisclosureToggle', 'DisclosureChevron'],
  summary: 'Optional diagnostics or management after the task, behind a titled toggle. Closed content is unmounted, so its reads start only when it is opened. One disclosure idiom: a leading right chevron that turns down when open, its ink on the content edge, the label after it. `DisclosureToggle` is the same toggle for content the caller places; `Disclosure` (`<details>`) draws the same chevron and label.',
  variants: [
    { name: 'defaultOpen', use: 'Starts open, uncontrolled.' },
    { name: 'open + onOpenChange', use: 'Controlled, when the open state lives in the URL or a parent.' },
    { name: 'DisclosureToggle', use: 'The toggle alone (controlled `open`), for content the caller places: "2 more settings" in a form, a picker under a "Where" row. Pass `aria-controls`.' },
    { name: 'DisclosureToggle dense', use: 'No 36px minimum height, for a summary row inside a dense list (a tool-call row, an activity line).' },
    { name: 'DisclosureChevron + DISCLOSURE_LABEL', use: 'For a `<summary>` none of the components can serve; without `open` the chevron follows its own `<details>`.' },
  ],
  states: ['closed (content unmounted)', 'open (content mounted)', 'focus-visible (accent ring)'],
  do: [
    'Put diagnostics, history or occasional management after the outcome and its next action.',
    'Title it with what is inside: "Delivery attempts", "Advanced settings".',
    'Let the content fetch on mount, so a closed section costs nothing.',
    'Use these for every disclosure, so the chevron leads in the same place everywhere.',
  ],
  dont: [
    'Hide required inputs or a known failure inside it.',
    'Hide the page\'s destructive management behind it as its only home without a heading that says so.',
    'Expect state inside it to survive closing; closing unmounts it.',
    'Hand-build a toggle with a trailing "⌄": next to selects it reads as a dropdown.',
  ],
  a11y: [
    'The toggle is a native button with `aria-expanded` and `aria-controls` pointing at the content region, which is `hidden` while closed.',
    'The chevron is `aria-hidden`; its turn animates only under `motion-safe`.',
    'It is a `<section>` but carries no accessible name of its own; the button text is the title.',
  ],
};
