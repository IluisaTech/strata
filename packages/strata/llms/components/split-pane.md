# SplitPane

> Content and a side pane with a separator the person drags or moves with the arrow keys.

Import: `import { SplitPane } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Layout and containers.

## When to use it
- Two working views side by side, such as a chat and its preview, where the person chooses the split.
- Give it storageKey so the chosen width holds on the next visit.
- Set collapseBelow, with paneLabel, so the side pane becomes a button opening a drawer in a narrow container.

## Use something else when
- For details beside content at a fixed width. → `CollapsiblePane` ([card](collapsible-pane.md))
- For a list and the chosen row's readout. → `ReadoutSplit` ([card](readout-split.md))

## Variants
- `secondary`: The resizable pane; `null` renders the primary alone with no separator.
- `storageKey`: Remembers this viewer's width in localStorage, stored once when a drag ends; a blocked store falls back to `defaultWidth`, and switching keys reads the new key's width before paint.
- `min / max / defaultWidth`: Pixel bounds for the secondary pane; the real ceiling also leaves the primary at least `min`.
- `stackBelow`: Below this viewport width (900 by default, `STACK_BELOW`) the secondary pane stacks underneath, full width, with no separator.
- `collapseBelow + paneLabel`: The collapse rule: below this container width (the kit default is 720, `PANE_COLLAPSE_BELOW`) the secondary pane is a button named `paneLabel` that opens it in a drawer, whatever the viewport. Replaces `stackBelow`.
- `minPrimary`: Opt-in minimum for the primary pane: the secondary is clamped to leave it on every render and container resize, and the panes stack when both minimums do not fit. The stored width is the viewer's intent: pushing against that ceiling keeps the wider remembered width, and `aria-valuemax` reports the real ceiling. Widths are measured in the root's content box, so padding on `className` (a page gutter) is outside both minimums.
- `gap`: Opt-in space between two boxed panes (ReadoutSplit's 16px): the separator fills it as a transparent drag target with a short grip centred at rest that runs full height in the accent on hover, focus and drag, and it counts in the `minPrimary` threshold (minPrimary + gap + min).

## States
- side by side
- dragging (accent separator, column-resize cursor)
- focus-visible (accent separator)
- stacked (narrow viewport, or with `minPrimary` a container too narrow for both minimums)
- primary only (no secondary)
- folded (a pane button and a drawer, with `collapseBelow`)

## Do
- Name the separator for what it changes, e.g. "Preview width".
- Pass a `storageKey` when a viewer would expect the width to stick.
- Read `STACK_BELOW` or `useNarrowerThan` in a pane that changes with the layout, instead of repeating 900.

## Don't
- Use it for a decision or a form over the page; those are `Dialog` and `Drawer`.
- Hand-roll a drag handle on a div; it would be unreachable from the keyboard.

## Accessibility
- The separator is a focusable `role="separator"` with `aria-orientation="vertical"`, an `aria-label`, and `aria-valuenow`, `aria-valuemin` and `aria-valuemax` in pixels.
- Left widens and Right narrows the secondary pane by 24px; Home takes it to its widest and End to `min`.
- Stacked, there is no separator and nothing to operate.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| SplitPane | `children` (required) | `ReactNode` |  | The primary pane — the one that keeps the remaining space. |
| SplitPane | `label` (required) | `string` |  | The separator's accessible name, e.g. "Preview width". |
| SplitPane | `secondary` | `ReactNode` |  | The resizable pane. `null` renders the primary alone, with no separator. |
| SplitPane | `storageKey` | `string` |  | `localStorage` key for this viewer's remembered width. |
| SplitPane | `min` | `number` | `320` |  |
| SplitPane | `max` | `number` | `1200` |  |
| SplitPane | `defaultWidth` | `number` | `520` |  |
| SplitPane | `stackBelow` | `number` | `STACK_BELOW` | Below this viewport width the second pane stacks underneath. Not used with `collapseBelow`. |
| SplitPane | `collapseBelow` | `number` |  | Opt-in, the collapse rule: below this **container** width (px; the kit's default is `PANE_COLLAPSE_BELOW`, 720) the second pane becomes a button named `paneLabel` that opens it in a drawer. Replaces `stackBelow`. |
| SplitPane | `paneLabel` | `string` |  | The folded pane's button label and drawer title. Default: `label`. |
| SplitPane | `minPrimary` | `number` |  | Opt-in: the first pane's own minimum width. With it the second pane is clamped to leave that much on every render and whenever the container resizes — not only while dragging — and when the container cannot hold both minimums the panes stack, as they do below `stackBelow`. The remembered width is kept, so the pane comes back when there is room. `aria-valuemax` then reports that real ceiling. Widths are measured in the root's content box, so padding on `className` (a page gutter) is outside both minimums and they are the panes' visible widths. |
| SplitPane | `gap` | `number` |  | Opt-in: the space between the panes in pixels (two boxes side by side, as `ReadoutSplit`'s `gap-4`). The separator fills it as a transparent drag target with a short grip centred at rest, which runs full height in the accent on hover, focus and drag. Without it the separator is the 4 px `bg-edge` rule. |
| SplitPane | `className` | `string` | `''` | Layout only. |

## Example

The code the site runs on its SplitPane page (`#/split-pane`), which has 1 more.

```tsx
import { SplitPane, Surface } from '@iluisa/strata/kit';

export default function TwoPanesAndASeparator() {
  // Drag the separator, or focus it and use the arrow keys.
  return (
    <div style={{ height: 220 }}>
      <Surface flush className="h-full">
      <SplitPane
        className="h-full"
        label="Preview width"
        defaultWidth={320}
        min={200}
        max={480}
        secondary={<p className="p-3 text-sm text-ink-muted">Preview</p>}
      >
        <p className="flex-1 p-3 text-sm text-ink-muted">Chat</p>
      </SplitPane>
      </Surface>
    </div>
  );
}
```
