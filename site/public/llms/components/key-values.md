# KeyValues

> Facts about one thing, each a label and a value.

Import: `import { KeyValues, KeyValue, ActorLine } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- The details of one record: region, owner, created, an ID.
- variant="grid" (two to four columns) for a short set of facts at the top of a page; variant="rows" for a longer list read top to bottom; variant="sentence" for a few facts in one line.
- KeyValue span="full" for a long value that takes the row.
- Pass state: loading keeps the labels and draws bars for the values.
- A value can be a StatusTag, an IdMeta or a link; keep it to one line where you can.

## Use something else when
- For many records compared across the same fields. → `DataTable` ([card](data-table.md))
- For a headline figure. → `StatTile` ([card](stat-tile.md))
- For two or three facts in one line under a name. → `DotFacts` ([card](dot-facts.md))
- For a fact a person sets; that is a form. → `Field` ([card](field.md))

## It replaces
- `DetailGrid`: folded in 0.2.0. The facts move to KeyValues and the columns to the page grid.
- `DetailGridFull`: folded in 0.2.0: KeyValue span="full".
- SentenceRows / Term: folded in 0.2.0: variant="sentence".

## Variants
- `grid (default)`: The label column fits the longest label up to 9rem; on a phone the pairs stay side by side in a 7rem column.
- `KeyValues`: A label column of up to 11rem and a value column, capped at the reading width so pairs stay pairs.
- `KeyValues variant="rows"`: One fact per ruled row, the value right-aligned in tabular figures: a panel's side column, a run's facts.

## States
- two columns (wide)
- one column (below sm)

## Do
- Use `KeyValues` for the facts of one object, with `KeyValue` rows inside it.
- Resolve ids to names in values; an id that must show is `IdMeta`.

## Don't
- Right-align a value across the page from its label.
- Build a two-column `<table>` for one object's facts; `count` in `@iluisa/strata/rails` counts raw tables.
- Put anything but `KeyValue` rows directly inside `KeyValues`; it is a `<dl>`.
- Stretch a short section to match its neighbour.
- Stack bordered cards to make a detail page; a section is a heading on the canvas, not a box.

## Accessibility
- `KeyValues` is a `<dl>` and each `KeyValue` a `<dt>` and `<dd>`, so a screen reader announces the pairs as a description list.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| KeyValues | `children` (required) | `ReactNode` |  | The facts: `KeyValue` elements. |
| KeyValues | `className` | `string` | `''` |  |
| KeyValues | `variant` | `'grid' \| 'rows' \| 'sentence'` |  | `grid` is a label column beside a value column; `rows` is one fact per ruled row with the value right-aligned, for a narrow panel; `sentence` sets the facts in one line parted by dots. Unset, it is `rows` inside a narrow pane and `grid` elsewhere. |
| KeyValues | `state` | `KitState` |  | The facts' state; inside an `AsyncRegion` the region's is used when this is not set. |
| KeyValues | `error` | `unknown` |  | `state="error"`: the failure. |
| KeyValues | `onRetry` | `(() => void)` |  | Called by the error message's Retry button. Without it, no Retry button is shown. |
| KeyValues | `empty` | `ReactNode` |  | `state="empty"`: what to say (a `StateMessage` by default). |
| KeyValues | `id` | `string` |  | An id for the `<dl>` itself; `data-*` attributes land there too, with no wrapper. |
| KeyValue | `label` (required) | `ReactNode` |  | The fact's name, drawn as its `<dt>`. |
| KeyValue | `children` (required) | `ReactNode` |  | The value, drawn as its `<dd>`. While the parent `KeyValues` loads it is drawn as a bar. |
| KeyValue | `span` | `'full'` |  | `full` gives a long value the row's whole width, with its label above it. Ignored in `sentence`. |
| ActorLine | `actor` (required) | `Actor \| null \| undefined` |  | Who did it: the agent and the person it acted for. Nothing renders when it is empty. |
| ActorLine | `verb` | `string` |  | "Launched", "Deployed", "Isolated". Captions only. |
| ActorLine | `when` | `DateInput` |  | When it happened; shown as "3 hours ago" with the full time on hover. Captions only. |
| ActorLine | `variant` | `'caption' \| 'by'` | `'caption'` | `caption` is a line of meta; `by` is the agent and person only, for a table column. |
| ActorLine | `className` | `string` | `''` |  |

## Taste rules that name it
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-19 The kit formats dates and numbers: Format dates, times, numbers, bytes and money through the kit, or through a component that formats them (`ActorLine`, `KeyValue`). Never call `toLocale*String` directly.
- T-25 The plane rule: most content sits on the canvas: Five things may draw a bordered plane (see TASTE.md).
- T-42 Aim for the instrument look: Aim for dense but calm instrument panels: a run header with a status pill and elapsed time, fact rows, node grids, a step rail, cost tables, and curves with bands and markers. Keep the copy discipline (T-33) and the neutral accent (T-02).

## Example

The code the site runs on its KeyValues page (`#/key-values`), which has 4 more.

```tsx
import { KeyValue, KeyValues } from '@iluisa/strata/kit';

export default function Grid() {
  return (
    <KeyValues>
      <KeyValue label="Cluster">cluster-a</KeyValue>
      <KeyValue label="Region">eu-west-1</KeyValue>
      <KeyValue label="Created">3 Oct, 14:05</KeyValue>
      <KeyValue label="Owner">Lee Wong</KeyValue>
    </KeyValues>
  );
}
```
