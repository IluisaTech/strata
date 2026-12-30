# StatTile

> A headline figure with its label and one line of context.

Import: `import { StatTile } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- Two to four figures at the top of a page: spend, uptime, open incidents.
- Set tone only when the number is a state, and onClick when the tile opens what it counts.
- Pass value={null} when it is not measured; never 0 for unknown.

## Use something else when
- For a value against a limit. → `Meter` ([card](meter.md))
- For a trend, add a sparkline. → `Sparkline` ([card](sparkline.md))
- For labelled facts that are not headline figures. → `KeyValues` ([card](key-values.md))

## Variants
- `size="md"`: The default tile, in a row of key figures.
- `size="sm"`: A fact in a row of four under a title, with the value at the section step.
- `unit`: A unit set small after the value ("per 1M", "tok/s").
- `tone`: Only when the number is itself a state (uptime 99.9%); never decoration.
- `onClick`: The tile opens what it counts; it becomes a button.
- `children`: In place of `value`, for a fact that is not a number.

## States
- default
- no value (an em dash)
- clickable (hover strengthens the edge)
- muted (70% opacity, not clickable)
- toned

## Do
- Label the tile with what it counts: "Open pull requests", "Monthly cost".
- Put the comparison or period in `subtext`: "vs. last week", "last 30 days".
- Pass `null` for a value that is not known yet, so the tile shows a dash.

## Don't
- Colour a number for emphasis; `tone` is for a number that is a state.
- Put a ring inside the tile or wrap it in another card.
- Use a tile for a number nobody acts on; a `KeyValue` row is quieter.

## Accessibility
- With `onClick` (and not `muted`) the tile is a native `<button type="button">`; its accessible name is all the text inside it, label first.
- Without `onClick` it is a plain div; the label is visible text, not a heading.
- The `icon` is not hidden automatically; pass an `aria-hidden` glyph.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| StatTile | `label` (required) | `string` |  | What the number is ("Requests today"). Shown small above the value. |
| StatTile | `value` | `string \| number \| null` |  | The figure. A number is formatted for the locale; `null` or unset shows "—". |
| StatTile | `subtext` | `string` |  | One muted line under the value ("of 10 GB"). |
| StatTile | `icon` | `ReactNode` |  | A small glyph in a well above the label. |
| StatTile | `onClick` | `(() => void)` |  | Makes the whole tile a button, for a figure that opens its detail. Ignored when `muted`. |
| StatTile | `muted` | `boolean` | `false` | Dims the tile, for a figure that does not apply now; a muted tile is never clickable. Default `false`. |
| StatTile | `size` | `'sm' \| 'md'` | `'md'` | `sm` is a compact tile for a row of facts under a title: tighter padding and a smaller value. `md` (default) is the full tile. |
| StatTile | `unit` | `string` |  | A unit set small after the value ("per 1M", "tok/s"). |
| StatTile | `tone` | `'danger' \| 'success' \| 'warning' \| 'info' \| 'neutral' \| 'violet'` |  | The value's colour, when the number *is* a state (uptime 99.9%). Never decoration. |
| StatTile | `children` | `ReactNode` |  | In place of `value`, for a fact that is not a number (input → output glyphs). |
| StatTile | `state` | `KitState` |  | The figure's state. `loading` draws the label with a bar for the value; `empty` draws "—"; `error` and `denied` say so in the tile. Inside an `AsyncRegion` the region's state is used when unset. |
| StatTile | `error` | `unknown` |  | The failure shown with `state="error"`. |
| StatTile | `onRetry` | `(() => void)` |  | Called by the Retry shown in the tile when the figure could not be read. |

## Taste rules that name it
- T-28 Reference pages may open with tiles and boxed sections: A reference page is one a developer studies before choosing, such as an AI model or a catalog entry. It may open with a row of `StatTile`s and put each section's content, tables included, in one bordered `Surface`. Everywhere else, T-25 stands.

## Example

The code the site runs on its StatTile page (`#/stat-tile`), which has 3 more.

```tsx
import { StatTile } from '@iluisa/strata/kit';

export default function ARowOfTiles() {
  return (
    <div className="page-content-read grid grid-cols-3 gap-3">
      <StatTile label="Repositories" value="12" />
      <StatTile label="Open pulls" value="3" subtext="waiting on review" />
      <StatTile label="Failing checks" value={0} />
    </div>
  );
}
```
