import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SectionBand',
  components: ['SectionBand'],
  summary: 'An app\'s section nav: a `BrowseBand` of grouped `NavItem` links beside the content, each a link to `${basePath}/${id}`. A child can drill it into one object\'s sections with `useSectionBandDrill`, under a link back to the list.',
  variants: [
    { name: 'SectionNavItem.group', use: 'A group heading the row sits under; a new heading starts when the group changes.' },
    { name: 'SectionNavItem.unlisted', use: 'A section reachable by its route but absent from the nav.' },
    { name: 'useSectionBandDrill(drill)', use: 'An open object (an environment) replaces the app\'s sections with its own until it unmounts.' },
    { name: 'hideBand', use: 'A detail route folds the nav away without remounting the section; the bar\'s crumb is the way back.' },
    { name: 'adoptable', use: 'Lets your app\'s own sidebar, when it adopts bands (`SectionBandHost`), draw these sections instead of a second column; off for a band inside one object\'s view.' },
    { name: 'SectionBandHost', use: 'The context your app shell provides (`{ adopt(band) => cleanup }`) to draw adoptable bands in its own sidebar.' },
    { name: 'hrefSearch', use: 'A query string carried onto every section link (`?org=…`).' },
  ],
  states: ['app sections', 'drilled (back link, object title, its sections)', 'folded (detail route)', 'adopted by the sidebar (no column of its own)', 'narrow (a Browse control named after the current section)'],
  do: [
    'Use it for an app\'s sections, with `onSectionChange` turning a choice into a route.',
    'Drill the band from an object\'s view instead of adding tabs to its bar.',
    'Label sections in sentence case, naming the reader\'s object: "Access keys", not a service name.',
    'Give it a full-height column to fill: `<main className="flex min-h-screen flex-col">` (or your shell\'s flex column). The band then runs the column\'s height, not the content\'s.',
    'Pass the page as children as you would to `<main>`: they sit in one content column beside the band (`flex min-w-0 flex-1 flex-col`), full width, parted from the band by the page gutter (`--band-gutter`, 2rem). Content that brings its own page padding sets `[--band-gutter:0]` on the band.',
  ],
  dont: [
    'Use a `Select` or `SegmentedControl` as section navigation.',
    'Keep the current section in component state only; it is a route, so it can be linked and reloaded.',
    'Put a service codename in `title` or a label; `count` in `@iluisa/strata/rails` counts service names in labels.',
  ],
  a11y: [
    'The band is an `<aside>` named "<title> sections" holding a `<nav>` with the same name; drilled, both take the object\'s title.',
    'Every row is a `NavItem`: a real link with `aria-current="page"` on the current section.',
    'Group headings and the nav heading are visible text, not headings in the outline.',
    'Below md the band sits behind a Browse button with `aria-expanded` and `aria-controls`; choosing a row closes it.',
  ],
};
