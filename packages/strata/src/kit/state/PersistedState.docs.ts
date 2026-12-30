import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'usePersistedState',
  components: ['usePersistedState'],
  summary: 'A person\'s own choice that should still hold next visit: a collapsed panel, a density, a column width, the last-used view. Kept through the `KitProvider` `storage` (`localStorage` under `strata.` by default, in memory when storage is blocked), versioned, and validated on read. From `@iluisa/strata/kit/state`.',
  variants: [
    { name: 'usePersistedState(key, default)', use: 'The common case: `[value, set, { reset }]`.' },
    { name: 'version + migrate', use: 'The stored shape changed: raise `version`, and `migrate(stored, fromVersion)` turns the old value into the new one (or `undefined` to drop it).' },
    { name: 'validate', use: 'A stored value that fails it is dropped and the default shows.' },
    { name: 'sync: true', use: 'Follow changes from other tabs (and a server adapter). Off by default.' },
  ],
  states: ['default (nothing stored)', 'stored', 'migrated (written back once)', 'dropped (unreadable, wrong version, fails validate)', 'storage blocked (memory only)', 'server render (the default)'],
  do: [
    'Name keys by surface and choice (`runs.filters-open`), never by a person or an id the address already carries.',
    'Plug in a `storage` adapter over the product\'s preferences endpoint when choices should follow the person across devices.',
  ],
  dont: [
    'Keep data in it: server data belongs to the app\'s data layer (the docs pair the kit with TanStack Query).',
    'Keep what a link should carry (a filter, a tab): that is `useUrlState`.',
    'Keep anything secret: the browser\'s storage is readable by any script on the origin.',
  ],
  a11y: [
    'A remembered choice must not hide where something went: a collapsed panel keeps its visible toggle and its name.',
  ],
};
