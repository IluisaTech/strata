# Surface

> A box: no frame, bordered or sunken, optionally titled, optionally the whole box as the target.

Import: `import { Surface } from '@iluisa/strata/kit';` · Core component. · Category: Layout and containers.

## When to use it
- A bordered group on a page, a readout well (sunken), or a chromeless group (none).
- A card that opens something: onClick or href, with selected for the chosen one.
- flush when the content is a table, a chart or a map.

## Use something else when
- For a titled part of a page with no box. → `Section` ([card](section.md))
- For records as rows. → `List` ([card](list.md))

## It replaces
- `Card`: folded in 0.2.0: frame="none".
- `Panel`: folded in 0.2.0: title, status (was tag), actions.
- `Well`: folded in 0.2.0: frame="sunken".
- `SectionCard`: folded in 0.2.0; the icon goes (one header idiom).
- `ChartCard`: folded in 0.2.0; the expand view is the caller's Dialog.
- `ClickableCard`: folded in 0.2.0: onClick, selected, density.
- `ResourceCard`: folded in 0.2.0: href, title, status.
- rounded-lg border border-edge bg-panel: `count` in `@iluisa/strata/rails` counts a hand-rolled box.

## Variants
- `frame="bordered"`: The panel edge and fill (the default); a table inside runs to its edges.
- `frame="none"`: A group on the page's own paper.
- `frame="sunken"`: A readout well inside a bordered box.
- `title / status / actions`: A header row at the group weight.
- `onClick / href`: The whole box is the target; its title is then plain text.
- `selected`: The chosen one of a set: the accent tint, the border width unchanged.
- `density="row"`: The same target in a dense list: no edge, the hover fill.
- `state`: Passed to the kit components inside; empty, error and denied are drawn in the frame.

## States
- bordered, none, sunken
- titled with status and actions
- clickable, link, selected, disabled
- loading, refreshing, empty, error, denied

## Do
- Use one frame per level; a bordered box inside a bordered box is the drift the fold removes.
- Give a clickable surface one target; put no buttons inside it.
- Pass `flush` when the content is a table, a chart or a map.

## Don't
- Hand-draw `rounded-lg border border-edge bg-panel p-4`; that is this component.
- Use a shadow; only floating layers have one.

## Accessibility
- With `onClick` it is a button (`aria-pressed` when selectable); with `href` a link.
- A box with no title and a `label` is a named region.
- Owning its state, it sets `aria-busy` and renders one visually hidden status.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Surface | `frame` | `'none' \| 'bordered' \| 'sunken'` | `'bordered'` | The box's edge: `bordered` (the default) is the panel edge and fill, `none` has no edge, `sunken` is a readout well inside a bordered box. |
| Surface | `title` | `ReactNode` |  | A header row (Section's, at the `group` weight). |
| Surface | `description` | `ReactNode` |  | One line under the title, shown or put behind a "?" as in `Section`. Drawn only with a `title`. |
| Surface | `actions` | `ReactNode` |  | Actions at the header's right. Not with `onClick`/`href` (a control inside a control). |
| Surface | `status` | `ReactNode` |  | A status beside the title (a `StatusTag`). |
| Surface | `count` | `ReactNode` |  | A muted number after the title. Drawn only with a `title`. |
| Surface | `onClick` | `((event: MouseEvent<HTMLElement, MouseEvent>) => void)` |  | The whole surface is the target: a button. |
| Surface | `href` | `string` |  | The whole surface is the target: a link to a path in the app. |
| Surface | `selected` | `boolean` | `false` | The selected one of a set (the accent tint). With `onClick`, says `aria-pressed`. |
| Surface | `disabled` | `boolean` | `false` | Turns off a clickable surface: a button is disabled, a link renders as a plain box, and the text is drawn faint. Default `false`. |
| Surface | `density` | `'card' \| 'row'` | `'card'` | `card` (default): padded box. `row`: a dense row target, no edge, hover fill. |
| Surface | `flush` | `boolean` | `false` | No padding: the content runs to the edges (a table, a chart, a map). |
| Surface | `state` | `KitState` |  | The box's state; inside an `AsyncRegion` the region's is used when unset. |
| Surface | `error` | `unknown` |  | The failure to explain when `state` is `error`; it is shown inside the frame in place of the content. |
| Surface | `onRetry` | `(() => void)` |  | Called by the error message's Retry button. Without it, no Retry button is shown. |
| Surface | `empty` | `ReactNode` |  | `state="empty"`: what to say. |
| Surface | `label` | `string` |  | Names the box for assistive technology when it has no title (a `region`). |
| Surface | `as` | `'div' \| 'section' \| 'article' \| 'li'` | `'div'` | The element to render, `div` by default. Ignored when `onClick` or `href` makes the surface a button or a link. |
| Surface | `id` | `string` |  | The id of the outer element, whatever it renders as. |
| Surface | `className` | `string` | `''` |  |
| Surface | `children` | `ReactNode` |  | The box's content. It is replaced by a message when the state is empty, failed or refused. |

## Taste rules that name it
- T-10 Radius by kind: Radius depends on the kind of element (see TASTE.md).
- T-11 One elevation: Only a floating thing has a shadow: a popover, a menu, a dialog, a drawer or a toast, using `shadow-raised` on `bg-raised`. Nothing in the page has a shadow.
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-15 No hand-built chrome: A bordered box is a `Surface`. A tag or badge is a `StatusTag` (a state) or a `TypeTag` (a kind). Never define a local `*Badge`, `*Chip` or `*Pill` that draws its own chrome.
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-25 The plane rule: most content sits on the canvas: Five things may draw a bordered plane (see TASTE.md).
- T-26 A top-level table is boxed: A table at the top level of a page is boxed: border, 8px radius and surface fill, scrolling inside the box. Inside a `Surface`, a split, a dialog, a drawer, a popover or a menu, it runs to that container's edges. `DataTable` and `List` do this for you.
- T-28 Reference pages may open with tiles and boxed sections: A reference page is one a developer studies before choosing, such as an AI model or a catalog entry. It may open with a row of `StatTile`s and put each section's content, tables included, in one bordered `Surface`. Everywhere else, T-25 stands.

## Example

The code the site runs on its Surface page (`#/surface`), which has 2 more.

```tsx
import { Button, KeyValue, KeyValues, StatusTag, Surface } from '@iluisa/strata/kit';

export default function Frames() {
  return (
    <div className="grid grid-cols-3 gap-4">
      <Surface
        title="Bordered"
        status={<StatusTag state="ready" />}
        actions={<Button size="sm">Open</Button>}
      >
        <Surface frame="sunken">
          <KeyValues variant="rows">
            <KeyValue label="Requests">1.2k/min</KeyValue>
            <KeyValue label="p95">84 ms</KeyValue>
          </KeyValues>
        </Surface>
      </Surface>
      <Surface frame="sunken" label="Readout">
        <KeyValues variant="rows">
          <KeyValue label="Sunken">a readout well</KeyValue>
          <KeyValue label="Use">inside a bordered box</KeyValue>
        </KeyValues>
      </Surface>
      <Surface frame="none" title="No frame">
        <p className="text-sm text-ink-muted">A group on the page's own paper.</p>
      </Surface>
    </div>
  );
}
```
