import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Breadcrumbs',
  components: ['Breadcrumbs'],
  summary: 'Where this page sits, each parent one click away. The last item is this page; a long trail, or one in a narrow container, folds its middle into a menu.',
  variants: [
    { name: 'Breadcrumbs overflow="menu-with-root"', use: 'Default: over three parents, the first and the last two stay and the rest go into a "…" menu.' },
    { name: 'Breadcrumbs overflow="menu"', use: 'Only the last two parents stay, where the root is in the page\'s own header.' },
    { name: 'Breadcrumbs overflow="wrap"', use: 'Every parent stays and the line wraps; for a print or a short trail that must be read whole.' },
    { name: 'Breadcrumbs link', use: 'Another router\'s link component; by default the kit\'s (`KitConfig.Link`).' },
  ],
  states: ['Short trail', 'Collapsed (a "…" menu)', 'Menu open', 'A truncated label (tooltip with the whole text)', 'A parent without a page (text, not a link)', 'Folded to a narrow container (root, menu, immediate parent, page)'],
  do: [
    'Name each parent as its own page names itself.',
    'Give every parent that has a page its `href`.',
    'Put it at the top of the page, above the heading.',
  ],
  dont: [
    'Make the current page a link.',
    'Use it for steps of a flow; that is a stepper.',
    'Write the separators yourself.',
  ],
  a11y: [
    'A `nav` landmark named "Breadcrumb" with an ordered list; the page is `aria-current="page"`.',
    'Separators are drawn and hidden from assistive technology.',
    'The "…" trigger is named "Show 3 more pages in the path" and opens a menu of real links; arrows move, Escape closes and returns focus to the trigger.',
    'A truncated label shows its whole text in a tooltip on hover and focus; the link\'s name is already the whole text, so it is not read twice.',
  ],
  guards: ['Breadcrumbs.test.tsx'],
};

/** The keyboard map the contract test walks. */
export const keyboard = [
  { keys: 'tab', does: 'Moves through the parents\' links and the "…" trigger in order.' },
  { keys: 'enter', does: 'Follows a link, or opens the "…" menu.' },
  { keys: 'down', does: 'In the menu, moves to the next parent.' },
  { keys: 'esc', does: 'Closes the menu and returns focus to the "…" trigger.' },
];
