# usePersistedState

> A person's own choice kept across visits (a collapsed panel, a density), versioned, validated, and safe when storage is blocked.

Import: `import { usePersistedState } from '@iluisa/strata/kit/state';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- A choice about how this person sees a screen, not what is on it.
- Raise version and pass migrate when the stored shape changes; pass validate so a stale value never reaches the screen.
- Pass KitProvider a storage adapter to keep choices on your server instead of this browser.

## Use something else when
- For a view someone would share; use useUrlState. → `useUrlState` ([card](url-state.md))
- For server data; that is your data layer's (for example TanStack Query).

## It replaces
- localStorage.getItem in a useState initialiser: it throws where storage is blocked, renders differently on the server and has no version.

## Variants
- `usePersistedState(key, default)`: The common case: `[value, set, { reset }]`.
- `version + migrate`: The stored shape changed: raise `version`, and `migrate(stored, fromVersion)` turns the old value into the new one (or `undefined` to drop it).
- `validate`: A stored value that fails it is dropped and the default shows.
- `sync: true`: Follow changes from other tabs (and a server adapter). Off by default.

## States
- default (nothing stored)
- stored
- migrated (written back once)
- dropped (unreadable, wrong version, fails validate)
- storage blocked (memory only)
- server render (the default)

## Do
- Name keys by surface and choice (`runs.filters-open`), never by a person or an id the address already carries.
- Plug in a `storage` adapter over the product's preferences endpoint when choices should follow the person across devices.

## Don't
- Keep data in it: server data belongs to the app's data layer (the docs pair the kit with TanStack Query).
- Keep what a link should carry (a filter, a tab): that is `useUrlState`.
- Keep anything secret: the browser's storage is readable by any script on the origin.

## Accessibility
- A remembered choice must not hide where something went: a collapsed panel keeps its visible toggle and its name.

## Functions
- `usePersistedState(key: string, defaultValue: T, options?: PersistedStateOptions<T>): [T, PersistedStateSetter<T>, { reset: () => void; }]`: A value kept for this person across visits. Returns `[value, set, { reset }]`.

## Example

The code the site runs on its usePersistedState page (`#/persisted-state`).

```tsx
import { SegmentedControl, Switch } from '@iluisa/strata/kit';
import { usePersistedState } from '@iluisa/strata/kit/state';

type Density = 'comfortable' | 'compact';
const isDensity = (v: unknown): v is Density => v === 'comfortable' || v === 'compact';

// Two choices kept for this person: reload the page and they hold. A stored
// value that is not one of the densities (an old version, a hand edit) is
// dropped and the default shows. Version 2 reads a version 1 value
// (`true`/`false`) through `migrate`.
export default function AChoiceThatHoldsNextVisit() {
  const [density, setDensity] = usePersistedState<Density>('example.density', 'comfortable', {
    version: 2,
    migrate: (stored) => (stored === true ? 'compact' : stored === false ? 'comfortable' : undefined),
    validate: isDensity,
  });
  const [open, setOpen] = usePersistedState('example.build-details', false);
  return (
    <div className="page-content-read space-y-4">
      <SegmentedControl
        label="Density"
        value={density}
        onChange={(v) => setDensity(v as Density)}
        segments={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]}
      />
      <Switch label="Show build details" checked={open} onChange={setOpen} />
    </div>
  );
}
```
