import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Tabs',
  components: ['Tabs', 'TabPanel'],
  summary: 'A choice of view over the same object: one row, one underline indicator, one height, real tabs. `TabPanel` is the content of the selected tab when the panel is on the same screen.',
  variants: [
    { name: 'bleed', use: 'A page\'s own tab row over a full-bleed table: the rule runs through the gutter to the pane\'s edges. Automatic for a row that is a direct child of `.page-content` / `.repo-tab-content`.' },
    { name: 'scrolling row', use: 'The selected tab is scrolled wholly into view; the side with more tabs past it fades, so a clipped label reads as "scrolls".' },
    { name: 'rule={false}', use: 'A row directly under a header that already draws the boundary; one surface, one hairline.' },
    { name: 'overflow="menu"', use: 'The collapse rule: tabs that do not fit the container go into a "More" menu after the row, lowest `priority` first; the selected tab never folds, and choosing one from the menu brings it into the row.' },
    { name: 'collapse', use: 'A row of more tabs than a phone can show; below md it becomes one kit `Select` naming the current tab.' },
    { name: 'idPrefix + TabPanel', use: 'The panel is adjacent to the row, so tab and panel reference each other by id.' },
    { name: 'TabItem.count / icon', use: 'A number beside the label (open pull requests, failing checks); a decorative leading glyph.' },
  ],
  states: ['selected (accent underline, ink, medium weight)', 'unselected (muted ink)', 'hover', 'disabled (faint, skipped by the arrow keys)', 'overflowing (scrolls without a scrollbar)', 'collapsed to a select (below md, with `collapse`)', 'folded (some tabs in "More", with `overflow="menu"`)'],
  do: [
    'Give every row a `label`; two tab rows on one page are otherwise two unnamed lists.',
    'Use `collapse` on a row of five or more tabs that a phone must reach.',
    'Use `TabPanel` only when the panel sits on the same screen as the row.',
  ],
  dont: [
    'Draw the selection as a filled pill or a box; the indicator is a line under the label.',
    'Use tabs as navigation between apps; a section nav is `SectionBand`.',
    'Cancel the rule with `border-b-0`; pass `rule={false}`.',
    'Add a "More" menu or collapse labels into icons.',
  ],
  a11y: [
    '`role="tablist"` named by `label`, each tab `role="tab"` with `aria-selected`; with `idPrefix`, `aria-controls` and the panel\'s `aria-labelledby` link the two.',
    'Roving tabindex: Tab enters the row once on the selected tab; Left and Right move and select (automatic activation, wrapping, skipping disabled tabs); Home and End jump to the ends.',
    '`TabPanel` is `role="tabpanel"` with `tabIndex={0}`, so its content is reachable even when nothing in it is focusable; an inactive panel is not rendered.',
    'The collapsed `Select` carries the row\'s `label` as its `aria-label`.',
  ],
};
