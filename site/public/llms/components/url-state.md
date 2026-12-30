# useUrlState

> State that belongs in the address (a tab, a filter, a sort, a page, a map view), typed by a codec, with defaults left out of the link.

Import: `import { useUrlState, useUrlStates } from '@iluisa/strata/kit/state';` · Specialist component: reach for the core set first. · Category: Navigation.

## When to use it
- What a person would send a colleague, or expect Back to undo.
- Refining what is shown (filter text, a filter, the sort, a map's pan and zoom) replaces the entry; going somewhere (a tab, a page, an opened item) pushes one.
- Import it from @iluisa/strata/kit/state. With a router, pass KitProvider a router adapter (React Router, Next.js: the State and links page has both).

## Use something else when
- For a person's own choice that should hold next visit; use usePersistedState. → `usePersistedState` ([card](persisted-state.md))
- For a whole list (search, filters, sort, page and selection) in one shape; use useListState. → `useListState` ([card](list-state.md))
- For a selection, a draft or anything secret: keep it in component state.

## It replaces
- useState plus a hand-written URLSearchParams effect: it writes defaults into links, pushes on every keystroke and breaks Back.

## Variants
- `history: 'replace' (default)`: Refining what is shown: filter text, a filter, the sort, a map's pan and zoom. Back leaves the page instead of replaying keystrokes.
- `history: 'push'`: Going somewhere: a tab, a page of results, an opened item. Back returns to it.
- `useUrlStates(schema, { prefix })`: Several values that change together in one history entry; `prefix` keeps two lists on one page apart.

## States
- default (not in the address)
- set
- unreadable text (the default shows; the address is left alone)
- server render (the default)

## Do
- Put in the address what a person would send a colleague, or expect Back to undo.
- Give every value a default, and keep the default the common case so most links stay bare.
- Pass a `KitProvider` `router` adapter when the app has a router (React Router, Next.js), so its navigation and the hooks agree.

## Don't
- Put a selection, a draft or a secret in the address: a link opens a view, never a half-finished action.
- Push on every keystroke: Back would step through the filter text a letter at a time.
- Read `window.location` beside the hook: the router adapter is the one reader.

## Accessibility
- Back and Forward restore the view the person left, so the browser's own controls work as a history of the screen.
- A pushed change is a navigation: move focus or announce as the page would for any route change.

## Functions
- `useUrlState(key: string, codec: UrlCodec<T>, defaultValue: T, options?: UrlStateOptions): [T, UrlStateSetter<T>]`: One value in the address. Returns `[value, set]`.
- `useUrlStates(schema: S, options?: { prefix?: string; }): [Values<S>, (changes: Partial<Values<S>>, opts?: UrlStateOptions | undefined) => void]`: Several values in the address that change together: a list's query, filters, sort and page. `set` takes the fields that change; one call is one history entry, pushed when any changed field pushes. `prefix` namespaces the keys, for two lists on one page (`prefix: 'runs.'` → `?runs.q=`).

## Example

The code the site runs on its useUrlState page (`#/url-state`).

```tsx
import { useSyncExternalStore } from 'react';
import { Field, Input, SegmentedControl } from '@iluisa/strata/kit';
import { url, useUrlState } from '@iluisa/strata/kit/state';

const VIEWS = ['overview', 'runs', 'settings'] as const;

// Shows the address so the example can be read: your page does not.
const subscribe = (on: () => void) => { window.addEventListener('popstate', on); const t = window.setInterval(on, 250); return () => { window.removeEventListener('popstate', on); window.clearInterval(t); }; };
const useSearch = () => useSyncExternalStore(subscribe, () => window.location.search, () => '');

// The view is a place: choosing one pushes an entry, so Back returns to the
// last view. The filter refines what is shown: typing replaces the entry, so
// Back leaves the page instead of replaying keystrokes. A value equal to its
// default is left out of the address.
export default function TabsAndAFilterInTheAddress() {
  const [view, setView] = useUrlState('demo.view', url.enum(VIEWS), 'overview', { history: 'push' });
  const [owner, setOwner] = useUrlState('demo.owner', url.string, '');
  const search = useSearch();
  return (
    <div className="page-content-read space-y-4">
      <SegmentedControl
        label="View"
        value={view}
        onChange={(v) => setView(v as (typeof VIEWS)[number])}
        segments={VIEWS.map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
      />
      <Field label="Owner">
        <Input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Anyone" />
      </Field>
      <p className="text-small text-ink-muted">
        Address query: <code className="font-mono text-xs text-ink">{search || '(none)'}</code>
      </p>
    </div>
  );
}
```
