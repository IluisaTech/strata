# LogView

> Log lines with time, level and facets to filter by.

Import: `import { LogView } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- A run, a build or a pod log, read in order.
- Add facets (replica, step) when one log mixes several sources.

## Use something else when
- For a command to copy. → `CommandBlock` ([card](command-block.md))
- For events as records to sort and open. → `DataTable` ([card](data-table.md))

## Variants
- `initialFacets`: Chips on at first render (`{ replica: 'web-2' }`) when the view opens from one replica; read once.
- `live + streaming`: Following a stream; the tag says Live or Reconnecting.
- `modes`: The caller's modes as one control: Live · Last hour · Range.
- `facets`: Chips per facet (replica, container) and `key:value` in search.
- `pinned`: Pin a chosen line; `null` pins nothing; omitted pins the first error.
- `limit`: Draw only the last N matching lines.

## States
- Live and following
- Scrolled up with Jump to latest
- A range
- First error pinned
- Filtered with no matches
- Invalid pattern
- Loading
- Failed
- Empty

## Do
- Pass the server's level when it sends one; the words are a fallback.
- Keep lines on the log view's own dark surface; it is dark in both themes.

## Don't
- Colour log text with page tones; mark the line in the gutter instead.
- Fetch inside it; the page holds the stream or the query.

## Accessibility
- The lines are a `log` region, focusable for keyboard scrolling. In live mode a screen reader hears a polite summary at most every 5 seconds ("3 new lines, 1 error. Latest: …"), so a busy stream does not drown out the page; `announce="lines"` reads every line (a quiet stream) and `announce="off"` reads none. A range announces nothing.
- Error and warning lines say so to assistive technology, not only by the gutter mark.
- An invalid pattern is an alert under the search box.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| LogView | `lines` (required) | `LogLine[]` |  | Every line held so far, oldest first. The view filters them and draws at most the last `limit`. |
| LogView | `label` | `string` | `'Logs'` | The region's name: "Logs for replica 2". |
| LogView | `live` | `boolean` | `false` | Follow the tail: new lines scroll into view while the reader is at the bottom. |
| LogView | `announce` | `'summary' \| 'lines' \| 'off'` | `'summary'` | What a screen reader hears as lines arrive in live mode. `summary` (default): a polite note at most every 5 seconds ("3 new lines, 1 error. Latest: …"), so a busy stream does not drown out everything else. `lines`: every appended line is read (the region is `aria-live="polite"`), for a quiet stream. `off`: nothing is announced. A range (not live) announces nothing. |
| LogView | `streaming` | `boolean` |  | In live mode, whether the stream is open (Live) or being reopened (Reconnecting). |
| LogView | `modes` | `Segment<M>[]` |  | The caller's modes: Live · Last hour · Range…. |
| LogView | `mode` | `M` |  | The selected mode, controlled. The mode control shows only with `modes`, `mode` and `onModeChange` all set. |
| LogView | `onModeChange` | `((m: M) => void)` |  | Called with the mode the reader picks; the caller switches what it streams or reads. |
| LogView | `facets` | `LogFacet[]` | `[]` | Facet chips: a replica, a container. Lines carry the values in `facets`. |
| LogView | `initialFacets` | `Record<string, string>` |  | Chips on at first render: `{ replica: 'web-2' }` when the view opens from one replica. Read once; the reader changes them after that. |
| LogView | `pinned` | `LogLine \| null` |  | The pinned line. Default: the first error. `null` pins nothing. |
| LogView | `actions` | `ReactNode` |  | After the lines: Open in Logs, Download. |
| LogView | `loading` | `boolean` | `false` | The first read is in flight: the region says "Loading…" in place of the lines. Default `false`. |
| LogView | `error` | `unknown` |  | The read failed: the thrown value (error contract). |
| LogView | `onRetry` | `(() => void)` |  | Called by the Retry button shown with `error`. |
| LogView | `empty` | `ReactNode` |  | What to say when there are no lines yet. |
| LogView | `limit` | `number` | `2000` | Draw at most the last this-many matching lines. |
| LogView | `className` | `string` | `''` |  |
| LogView | `picked` | `string \| null` |  | The id of the line the reader picked (or a link opened at). It is highlighted and scrolled into view once, when it first appears. |
| LogView | `onPickLine` | `((line: LogLine) => void)` |  | Makes lines pickable: each line's time becomes a button that calls this with the line. The caller acts on the pick (copy a link, ask about it) and passes the id back as `picked`. |

## Example

The code the site runs on its LogView page (`#/log-view`), which has 2 more.

```tsx
import { LogView, type LogLine } from '@iluisa/strata/kit';

const t0 = Date.UTC(2026, 9, 30, 12, 0, 0);
const lines: LogLine[] = [
  { id: '1', ts: t0, text: 'Pulling image registry.acme.dev/payments:1.4.2' },
  { id: '2', ts: t0 + 2_000, text: 'Image pulled in 1.8s' },
  { id: '3', ts: t0 + 4_000, text: 'Starting server on :8080' },
  { id: '4', ts: t0 + 9_000, text: 'warning: connection pool at 80%', level: 'warn' },
  {
    id: '5',
    ts: t0 + 12_000,
    text: 'error: could not reach invoices: connection refused',
    level: 'error',
  },
  { id: '6', ts: t0 + 13_000, text: 'Retrying in 5s' },
];

export default function ARunLog() {
  return <LogView label="Run log" lines={lines} />;
}
```
