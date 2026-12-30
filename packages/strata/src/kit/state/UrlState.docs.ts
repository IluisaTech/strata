import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'useUrlState',
  components: ['useUrlState', 'useUrlStates'],
  summary: 'State that belongs in the address: a tab, a filter, a sort, a page of results, a map view. Typed through a codec (`url.string`, `url.number`, `url.enum`, `url.array`, `url.date`, `url.sort`, `url.mapView`); a value equal to its default is left out, so a link carries only what differs. From `@iluisa/strata/kit/state`; the router is the `KitProvider` `router` (the History API by default).',
  variants: [
    { name: 'history: \'replace\' (default)', use: 'Refining what is shown: filter text, a filter, the sort, a map\'s pan and zoom. Back leaves the page instead of replaying keystrokes.' },
    { name: 'history: \'push\'', use: 'Going somewhere: a tab, a page of results, an opened item. Back returns to it.' },
    { name: 'useUrlStates(schema, { prefix })', use: 'Several values that change together in one history entry; `prefix` keeps two lists on one page apart.' },
  ],
  states: ['default (not in the address)', 'set', 'unreadable text (the default shows; the address is left alone)', 'server render (the default)'],
  do: [
    'Put in the address what a person would send a colleague, or expect Back to undo.',
    'Give every value a default, and keep the default the common case so most links stay bare.',
    'Pass a `KitProvider` `router` adapter when the app has a router (React Router, Next.js), so its navigation and the hooks agree.',
  ],
  dont: [
    'Put a selection, a draft or a secret in the address: a link opens a view, never a half-finished action.',
    'Push on every keystroke: Back would step through the filter text a letter at a time.',
    'Read `window.location` beside the hook: the router adapter is the one reader.',
  ],
  a11y: [
    'Back and Forward restore the view the person left, so the browser\'s own controls work as a history of the screen.',
    'A pushed change is a navigation: move focus or announce as the page would for any route change.',
  ],
};
