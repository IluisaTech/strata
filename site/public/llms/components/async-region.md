# AsyncRegion

> One read in its states (failed, loading, refreshing, empty, data) on the kit clock, handed to the kit components inside.

Import: `import { AsyncRegion, RegionState, useResource, KitProvider, useKit } from '@iluisa/strata/kit';` · Core component. · Category: Feedback and states.

## When to use it
- Any region that renders the result of one read.
- Pass placeholder (the data shape, empty) and the kit components inside draw their own loading shapes: a table its header, a section its title.
- Nothing shows for the first second, a placeholder is held 400 ms, Progress joins at 3 s and a background sentence at 10 s; a reload with data on screen draws a line, never a placeholder.
- Pair it with useResource, which aborts stale reads and keeps the last data while reloading.
- Give it the empty state; it shows only after a read that succeeded.

## Use something else when
- For one table that is the whole region; pass the table state. → `DataTable` ([card](data-table.md))
- For a chart; the charts take loading and error too. → `LineChart` ([card](line-chart.md))

## It replaces
- Hand-written loading ? … : error ? … : empty ? … ternaries: the loading-ternary rule finds them; codemod-states rewrites the plain ones.
- `Skeleton`: folded in 0.2.0: the components draw their own placeholder.
- `loadingFallback`: deprecated in 0.2.0: pass placeholder.

## Variants
- `empty`: What a successful read with nothing in it says; usually a `StateMessage kind="empty"`.
- `isEmpty`: When "nothing" is not `null` or an empty array (an object with an empty list inside).
- `placeholder`: The data the children render with while the first read runs, so the kit components inside draw their own shapes.
- `loadingFallback`: Deprecated: a loading shape of your own, drawn after the delay.
- `RegionState`: Hands an already-timed state to the components inside (AsyncRegion does this for you).
- `onRetry`: Defaults to `resource.reload`; pass one when retry means more than reading again.

## States
- failed (ErrorState with Retry)
- loading: nothing for 1 s, then placeholders (held 400 ms), Progress after 3 s, a background sentence after 10 s
- refreshing (last data stays, header line)
- empty
- data
- disabled read (renders nothing until data arrives)

## Do
- Read with `useResource` and render with `AsyncRegion`, so the four states cannot overlap.
- Keep the thrown value as the error; `ErrorState` reads the trace id off it.
- Use `DataTable`'s own `error` prop when the region is a single table.

## Don't
- Catch a failed read into an empty list.
- Render an empty state in the same pass as an `ErrorState`.
- Write your own loading spinner beside it.

## Accessibility
- Its root (`display: contents`) carries `aria-busy` while loading or refreshing, and it renders the one visually hidden `role="status"`; placeholder parts are `inert` and `aria-hidden`.
- Only one state is in the DOM at a time, so a screen reader never hears "failed" and "there are none" together.

## Functions
- `useResource(load: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[], options?: { enabled?: boolean; }): Resource<T>`: One read, with its four states. `load` receives an `AbortSignal` that fires when the deps change or the component unmounts, and a stale answer is dropped either way — a slow first read can never overwrite a fast second.
- `useKit(): KitConfig`: The kit's configuration: the nearest provider's, else `configureKit`'s, else the defaults.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| AsyncRegion | `resource` (required) | `Pick<Resource<T>, 'loading' \| 'error' \| 'data'> & { reload?: (() => void) \| undefined; }` |  | The read to draw: its `data`, `error` and `loading`, and optionally `reload`, which Retry calls unless `onRetry` is given. |
| AsyncRegion | `children` (required) | `(data: T) => ReactNode` |  | Draws the data once it has loaded (and the `placeholder` data while it loads). |
| AsyncRegion | `empty` | `ReactNode` |  | What a successful read with nothing in it says. Usually a `StateMessage kind="empty"`. |
| AsyncRegion | `isEmpty` | `((data: T) => boolean)` | `defaultIsEmpty` | Decides whether a successful read counts as empty, which shows `empty`. By default `null`, `undefined` and an empty array are empty. |
| AsyncRegion | `placeholder` | `Partial<T>` |  | The data `children` is rendered with while the first read runs (`[]` for a list, `{ items: [] }` for an object with one), so the kit components inside draw their own placeholders. Without it the region draws placeholder rows. |
| AsyncRegion | `label` | `string` |  | What is loading, for the status ("Clusters: Loading…"). |
| AsyncRegion | `onRetry` | `(() => void)` |  | Defaults to `resource.reload`. |
| AsyncRegion | `loadingFallback` | `ReactNode` |  | A loading shape of your own, drawn after the delay. |
| RegionState | `value` (required) | `Omit<RegionStateValue, 'owner'>` |  | The state to hand down: `state`, `phase`, and the `error` and `onRetry` for a failure. |
| RegionState | `children` | `ReactNode` |  | The components that draw that state inside their own frame. |
| useResource() | `data` | `T \| undefined` |  | The last answer; it stays while a reload runs. `undefined` before the first. |
| useResource() | `error` | `unknown` |  | The thrown value, untouched — `ErrorState` reads the trace id off it. |
| useResource() | `loading` | `boolean` |  | A read is running (the first, or a reload). |
| useResource() | `reload` | `() => void` |  | Read again. Keeps the last data on screen while it runs. |
| KitProvider | `value` (required) | `KitConfig` |  | Your product's values: start from `KIT_DEFAULTS` and override what differs. |
| KitProvider | `children` | `ReactNode` |  | The app, or the part of it these values apply to. |
| useKit() | `Link` | `ComponentType<KitLinkProps>` |  | How a path in the app is followed: your router's link. The default is a plain `<a>`. |
| useKit() | `errorFacts` | `(error: unknown, ids?: { traceId?: string \| undefined; requestId?: string \| undefined; } \| undefined) => ErrorFacts` |  | The product's resolver: a thrown value, and ids the caller already read, to the facts drawn. |
| useKit() | `errors` | `KitErrors` |  | The error surfaces' words and actions (Retry, Details), as your product says them. |
| useKit() | `strings` | `KitStrings` |  | The kit's own words (Close, Copy, Loading…), for a product that says them differently. |
| useKit() | `openTrace` | `((traceId: string) => void)` |  | Open one trace's view; absent, Look up is not offered. |
| useKit() | `reads` | `{ waiting: () => boolean; resend: () => void; }` |  | Reads that can be sent again while the first attempt keeps going. With it, a loading state that has lasted `stillLoadingAfterMs` offers Try again. |
| useKit() | `timing` | `Partial<KitTiming>` |  | When a loading region shows itself. Optional, and every field has a default (`KIT_TIMING`), so a 0.1.0 config still type-checks. |
| useKit() | `motion` | `'system' \| 'reduce'` |  | The app's own motion setting, beside the system's: `'reduce'` turns the kit's motion off (entrances cut to a frame, no exit pictures, no stack slides) whatever `prefers-reduced-motion` says, for a product with its own "Reduce motion" preference. Optional: the default (`'system'`) follows the system. |
| useKit() | `toastPlacement` | `ToastPlacement` |  | Where the app's toast stack sits on a desktop when `ToastRegion` is given no `placement`: top or bottom, at the start, centre or end (`'bottom-end'` by default). A phone keeps the stack at the top. |
| useKit() | `properNouns` | `readonly string[]` |  | Your product's own names, which keep their capital mid-sentence ("Set up Billing"): `StateMessage kind="unconfigured"` lowers any other first word ("Set up artifact signing"). Vendor names and acronyms are already kept. |
| useKit() | `router` | `KitRouter` |  | The router the state hooks (`@iluisa/strata/kit/state`) read and write the address through, and hold a navigation with while a page has unsaved changes. Optional: the default is the History API. |
| useKit() | `storage` | `KitStorage` |  | Where `usePersistedState` keeps a person's choices. Optional: the default is `localStorage` (prefix `strata.`), falling back to memory when blocked. |
| useKit() | `frames` | `KitFrameConfig` |  | Where `AppFrame` may frame from: the frames-only domain for third-party content (`sandboxDomain`) and the product's own frame hosts (`platformHosts`). Optional; unset, `AppFrame` frames nothing of that kind and says so (it fails closed). `appFrameSources(frames)` is the CSP `frame-src` the page must allow. |

## Taste rules that name it
- T-17 One component, all its states: Every data-bearing component takes `state`, one of `ready`, `loading`, `refreshing`, `stale`, `empty`, `error` or `denied`. It can also inherit the state from `AsyncRegion`. The component draws that state inside its own frame. A page never writes `loading ? <Skeleton/> : <X/>` beside it.

## Example

The code the site runs on its AsyncRegion page (`#/async-region`), which has 2 more.

```tsx
import { AsyncRegion, StateMessage, useResource } from '@iluisa/strata/kit';

// Stands in for an API call; useResource aborts it when deps change.
async function listBuckets(_signal: AbortSignal): Promise<string[]> {
  return ['payments-archive', 'invoices-exports'];
}

export default function WithUseResource() {
  const buckets = useResource(listBuckets, []);
  return (
    <div className="page-content-read">
      <AsyncRegion
        resource={buckets}
        empty={<StateMessage kind="empty" compact what="No buckets yet" />}
      >
        {(names) => (
          <ul>
            {names.map((n) => (
              <li
                key={n}
                className="flex h-9 items-center border-b border-edge text-sm text-ink last:border-b-0"
              >
                {n}
              </li>
            ))}
          </ul>
        )}
      </AsyncRegion>
    </div>
  );
}
```
