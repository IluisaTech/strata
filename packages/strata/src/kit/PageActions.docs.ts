import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'PageActions / BrowseBand',
  components: ['PageActions', 'BrowseBand'],
  summary: '`PageActions` is a page heading\'s action slot: the primary stays a button and the secondaries fold into one "More actions" menu when the slot is short of room, lowest `priority` first (or always, with `compact`). `BrowseBand` is a secondary band beside the content (a section nav, a file tree) that becomes a Browse control below md.',
  variants: [
    { name: 'PageAction priority', use: 'How long a secondary stays a button when the heading is short of room; higher stays longer.' },
    { name: 'PageActions compact', use: 'Keeps occasional actions in the menu at every viewport.' },
    { name: 'PageAction tone="danger"', use: 'A destructive secondary action, toned in both the button and the menu item.' },
    { name: 'BrowseBand band as a function', use: 'Receives `close`, so choosing a link closes the band on a phone.' },
    { name: 'BrowseBand hideBand', use: 'Shows the content alone (a detail route) without remounting it.' },
    { name: 'BrowseBand rowUnderBar', use: 'The content draws its own bar; below md the Browse row goes under that bar.' },
    { name: 'BrowseBand open / onOpenChange', use: 'Controls the narrow-screen band from outside.' },
  ],
  states: ['wide (all actions as buttons; band beside the content at the nav width)', 'narrow (actions folded into the menu; Browse control shown)', 'band open (content hidden)', 'band closed (content shown)'],
  do: [
    'Pass the page\'s one primary as `primary` and every other action in `secondary`.',
    'Name the band for what it holds: "Repository files", "Organization sections".',
    'Let a deep link land on the content; the band waits behind Browse on a phone.',
  ],
  dont: [
    'Put a second primary in `secondary`.',
    'Hide a band\'s content by unmounting it; both stay mounted so a file tree keeps loading.',
    'Use a `Select` or `SegmentedControl` as a section nav; that is `SectionBand` or this band.',
  ],
  a11y: [
    'The folded menu is a `MenuButton` named by `menuLabel` ("More actions"), with the menu semantics and focus return of `Popover`.',
    'The band is an `<aside>` named by `label`; below md it is `hidden` until opened.',
    'The Browse button carries `aria-expanded` and `aria-controls` pointing at the band; its glyphs are `aria-hidden`.',
  ],
};
